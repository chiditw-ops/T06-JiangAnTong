package cn.jiangantong.capsulewriter;

import android.app.*;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.nfc.*;
import android.nfc.tech.Ndef;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.InputStream;
import java.util.Arrays;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/** Offline, foreground-only, two-tap writer. The first tap never modifies a tag. */
public final class WriterActivity extends Activity {
    private static final int PICK = 11, INK = 0xff231936, DIM = 0xff685f79,
            ACCENT = 0xff6723ce, GREEN = 0xff047254, WARN = 0xffac4519;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicInteger revision = new AtomicInteger();
    private NfcAdapter adapter;
    private TextView file, status, size, notes;
    private Button choose, confirm, cancel;
    private LinearLayout body;
    private AlertDialog prompt;
    private Capsule source;
    private byte[] inspected, armed;
    private int knownCapacity;
    private boolean foreground, reading, importing, listening;
    private long expires;
    private final Runnable timeout = () -> {
        if (armed != null) stop("等待已超时，未写入。请重新贴卡检查。");
    };

    private int dp(int n) { return Math.round(getResources().getDisplayMetrics().density * n); }
    private GradientDrawable rounded(int fill, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill); d.setCornerRadius(dp(radius));
        return d;
    }
    private void add(LinearLayout parent, View view, int space) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(space);
        parent.addView(view, params);
    }
    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setBackground(rounded(0xffffffff, 18));
        c.setPadding(dp(18), dp(16), dp(18), dp(16));
        add(body, c, 15);
        return c;
    }
    private TextView label(LinearLayout parent, String text, int sp, int color, boolean bold, int space) {
        TextView v = new TextView(this);
        v.setText(text); v.setTextColor(color); v.setTextSize(sp);
        if (bold) v.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        v.setLineSpacing(dp(2), 1.05f); add(parent, v, space);
        return v;
    }
    private Button button(LinearLayout parent, String text, boolean primary, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(text); b.setAllCaps(false); b.setTextSize(15); b.setMinHeight(dp(48));
        b.setTextColor(primary ? 0xffffffff : ACCENT);
        b.setBackground(rounded(primary ? ACCENT : 0xfff0eaff, 24));
        b.setOnClickListener(action); add(parent, b, 12);
        return b;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        ScrollView outer = new ScrollView(this);
        outer.setBackgroundColor(0xfff6f4fb); outer.setFitsSystemWindows(true);
        body = new LinearLayout(this);
        body.setPadding(dp(18), dp(22), dp(18), dp(26));
        body.setOrientation(LinearLayout.VERTICAL);
        outer.addView(body, new ScrollView.LayoutParams(-1, -2)); setContentView(outer);
        label(body, "江岸通    /    时间胶囊", 14, ACCENT, true, 0);
        TextView title = label(body, "写入 NFC 卡", 27, INK, true, 6);
        int icon = getApplicationInfo().icon;
        if (icon != 0) {
            android.graphics.drawable.Drawable art = getDrawable(icon);
            art.setBounds(0, 0, dp(42), dp(42));
            title.setCompoundDrawables(art, null, null, null); title.setCompoundDrawablePadding(dp(8));
        }
        label(body, "可先贴卡查看容量。全程离线，无需输入口令。", 14, DIM, false, 6);
        LinearLayout first = card();
        label(first, "01    选择密信", 17, INK, true, 0);
        file = label(first, "在时间胶囊封存信件后，选择写入 NFC 卡，导出 Mark.ndef。", 14, DIM, false, 8);
        choose = button(first, "选择本机 .ndef 文件", false, v -> pick());
        LinearLayout second = card();
        label(second, "02    贴卡检查", 17, INK, true, 0);
        size = label(second, "等待贴卡", 23, ACCENT, true, 10);
        status = label(second, "", 15, INK, false, 7);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        confirm = button(second, "确认写入这张空白卡", true, v -> ask());
        cancel = button(second, "取消写入", false, v -> stop("写入已取消。重新贴卡可再次检查。"));
        notes = label(body, "仅使用自己的空白 NDEF 卡。卡内只含加密正文链接，图案随完整密信保存。请另存离线备份并分开保管口令。", 13, DIM, false, 15);
        adapter = NfcAdapter.getDefaultAdapter(this);
        show("请将卡片靠近手机背面的 NFC 感应区。", INK);
    }

    private void show(String text, int color) {
        status.setTextColor(color); status.setText(text);
        confirm.setVisibility(inspected != null && armed == null ? View.VISIBLE : View.GONE);
        cancel.setVisibility(armed != null ? View.VISIBLE : View.GONE);
        choose.setEnabled(!reading && !importing && armed == null);
        choose.setAlpha(choose.isEnabled() ? 1f : .55f);
    }
    private void clearApproval() {
        ui.removeCallbacks(timeout); armed = null; inspected = null; knownCapacity = 0;
        if (prompt != null) { prompt.dismiss(); prompt = null; }
    }
    private void stop(String text) {
        clearApproval(); show(text, DIM);
    }

    @Override protected void onResume() {
        super.onResume(); foreground = true;
        if (adapter == null) { show("手机不支持 NFC。请使用带 NFC 的安卓手机。", WARN); return; }
        if (!adapter.isEnabled()) { show("请在系统设置开启 NFC 后返回。", WARN); return; }
        try {
            int epoch = revision.get();
            int flags = NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B |
                        NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V;
            adapter.enableReaderMode(this, tag -> ui.post(() -> tap(epoch, tag)), flags, null);
            listening = true;
            if (!importing && !reading) show("请贴上自己的卡片。首次检查只读取容量和状态。", INK);
        } catch (RuntimeException e) {
            show("无法启动 NFC，请检查开关和系统权限。", WARN);
        }
    }
    @Override protected void onPause() {
        foreground = false;
        revision.incrementAndGet();
        clearApproval();
        size.setText("等待贴卡");
        if (listening) {
            listening = false;
            try { adapter.disableReaderMode(this); } catch (RuntimeException ignored) {}
        }
        super.onPause();
    }
    @Override protected void onDestroy() {
        source = null; io.shutdownNow(); super.onDestroy();
    }

    private void pick() {
        if (reading || importing || armed != null) return;
        clearApproval();
        Intent select = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*").putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        try { startActivityForResult(select, PICK); }
        catch (RuntimeException ex) { show("未找到系统文件选择器，请使用可用的文件管理器。", WARN); }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK || result != RESULT_OK) return;
        final Uri uri = data == null ? null : data.getData();
        importing = true; source = null; clearApproval(); size.setText("等待贴卡");
        file.setText("正在读取本机文件…"); show("正在核对格式。", DIM);
        io.execute(() -> {
            Capsule parsed = null;
            try {
                if (uri == null || !"content".equals(uri.getScheme())) throw new IllegalArgumentException();
                try (InputStream stream = getContentResolver().openInputStream(uri)) {
                    Capsule candidate = Capsule.load(stream);
                    NdefMessage msg = new NdefMessage(candidate.file);
                    if (msg.getRecords().length == 1 && Arrays.equals(candidate.file, msg.toByteArray()))
                        parsed = candidate;
                }
            } catch (Exception ignored) {}
            final Capsule selected = parsed;
            ui.post(() -> {
                if (isDestroyed()) return;
                importing = false; source = selected;
                file.setText(selected == null ? "未导入。请选择时间胶囊导出的原始 Mark.ndef 文件。"
                    : "加密正文链接  ·  " + selected.file.length + " B\n" + selected.origin);
                choose.setText(selected == null ? "重新选择文件" : "更换密信");
                if (!listening) show("请检查手机是否支持 NFC，并在系统设置中开启。", WARN);
                else show("靠近自己的空白卡，检查可用容量。", INK);
            });
        });
    }

    private void ask() {
        if (source == null || inspected == null || reading || !foreground || prompt != null) return;
        prompt = new AlertDialog.Builder(this)
            .setTitle("确认写入密信？")
            .setMessage("请核对你信任的读信站点\n" + source.origin +
                "\n\n将写入 " + source.file.length + " B。请先移开卡片。确认后 30 秒内再贴同一张空白卡，写入并自动回读。")
            .setNegativeButton("取消", null)
            .setPositiveButton("确认写入", (d, which) -> {
                if (!foreground || inspected == null || reading) return;
                armed = inspected; expires = SystemClock.elapsedRealtime()+30000;
                ui.postDelayed(timeout, 30000);
                show("请移开卡片，再将同一张卡贴回。回读完成前保持不动。", ACCENT);
            }).create();
        prompt.setOnDismissListener(d -> {if (prompt == d) prompt = null;});
        prompt.show();
    }

    private void tap(int epoch, Tag tag) {
        if (!foreground || epoch != revision.get() || reading || importing || prompt != null || tag == null) return;
        byte[] approved = armed;
        int priorSize = knownCapacity;
        long deadline = expires;
        clearApproval(); reading = true;
        final Capsule input = source;
        size.setText("正在识别");
        show(approved == null ? "正在检查卡片…" : "正在复核卡片，请勿移开。", DIM);
        io.execute(() -> {
            Result r = inspect(epoch, tag, input, approved, priorSize, deadline);
            ui.post(() -> {
                if (isDestroyed()) return;
                reading = false;
                if (epoch != revision.get() || !foreground) {
                    size.setText("请重新贴卡");
                    show("操作中断。请重新贴卡核验，已有记录不会被覆盖。", WARN);
                    return;
                }
                inspected = r.uid; knownCapacity = r.limit;
                size.setText(r.limit > 0 ? r.limit + " B  ·  NDEF 容量" : "容量未知");
                show(r.message, r.color);
            });
        });
    }

    static final class Result {
        final int limit, color;
        final String message;
        final byte[] uid;
        Result(int max, String text, int tone, byte[] id) {
            limit = max; message = text; color = tone; uid = id;
        }
    }
    private static boolean blank(NdefMessage msg) {
        if (msg == null) return true;
        NdefRecord[] records = msg.getRecords();
        return records.length == 1 && records[0].getTnf() == NdefRecord.TNF_EMPTY &&
                records[0].getPayload().length == 0 && records[0].getType().length == 0 &&
                records[0].getId().length == 0;
    }
    private Result inspect(int epoch, Tag tag, Capsule src, byte[] approved, int prior, long deadline) {
        int limit = 0; boolean started = false, written = false;
        try (Ndef card = Ndef.get(tag)) {
            if (card == null) return new Result(0, "无法读取 NDEF。请改用已格式化的空白 NDEF 卡。", WARN, null);
            limit = card.getMaxSize();
            final byte[] id = tag.getId();
            if (approved != null && (!Capsule.same(approved, id) || prior != limit))
                return new Result(limit, "卡片已换，未写入。请重新贴卡检查。", WARN, null);
            card.connect();
            NdefMessage current = card.getNdefMessage();
            if (src != null && current != null && Capsule.same(src.file, current.toByteArray()))
                return new Result(limit, "回读一致。卡内密信与文件完全相同，未重复写入。", GREEN, null);
            int requested = src == null ? 0 : src.file.length;
            switch (Capsule.check(blank(current), card.isWritable(), limit, requested, id)) {
                case OCCUPIED: return new Result(limit, "已有其他记录，未覆盖。请选择自己的空白卡。", WARN, null);
                case READ_ONLY: return new Result(limit, "此卡只读，无法写入。", WARN, null);
                case NO_CAPACITY: return new Result(limit, "未能确认可用容量，请换卡。", WARN, null);
                case NO_DATA: return new Result(limit, "已确认空白且可写。请导入密信后重新贴卡。", GREEN, null);
                case TOO_LARGE: return new Result(limit, "密信超出 " + (requested-limit) +
                        " B。请在网页填写 " + limit + " B 进行精简，或换大容量卡。", WARN, null);
                case NO_ID: return new Result(limit, "无法识别卡片编号，不能进行二次确认。请换卡。", WARN, null);
                case READY: break;
                default: throw new IllegalStateException();
            }
            if (approved == null)
                return new Result(limit, "空白可写。写入后剩余 " + (limit-requested) + " B。请移开卡片，再确认写入。", GREEN, id.clone());
            NdefMessage msg = new NdefMessage(src.file);
            if (SystemClock.elapsedRealtime() >= deadline || epoch != revision.get())
                return new Result(limit, "确认已失效，请重新贴卡检查。", WARN, null);
            started = true;
            card.writeNdefMessage(msg);
            written = true;
            NdefMessage read = card.getNdefMessage();
            if (read == null || !Capsule.same(src.file, read.toByteArray()))
                return new Result(limit, "写入后回读不一致。请保留备份，重新贴卡核验。", WARN, null);
            return new Result(limit, "写入成功，回读一致。可移开卡片，退出助手后碰卡打开。", GREEN, null);
        } catch (Exception ignored) {
            String text = written ? "写入已返回，回读还未确认。请重新贴卡核验。"
                    : started ? "写入中断，结果未知。请重新贴卡核验。"
                    : "无法完成检查。请移开卡片并重新贴近。";
            return new Result(limit, text, WARN, null);
        }
    }
}
