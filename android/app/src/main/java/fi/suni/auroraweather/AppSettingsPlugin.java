package fi.suni.auroraweather;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Sovelluksen oma järjestelmäasetussivu (päätös 39, 2026-11-10): hälytysnäkymän "Avaa asetukset" -nappi, kun
 * ilmoituslupa on evätty tai sijainti puuttuu. Paketin tunniste luetaan käynnissä olevasta sovelluksesta, joten
 * sama koodi avaa oikean sivun sekä tuotannossa (fi.suni.auroraweather) että Devissä (.dev). Rekisteröinti
 * MainActivityssä. iOS käyttää AppLauncher-lisäosaa (app-settings:), joten tätä ei ole iOS:llä.
 */
@CapacitorPlugin(name = "AppSettings")
public class AppSettingsPlugin extends Plugin {

    @PluginMethod
    public void open(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", getContext().getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Asetussivua ei voitu avata: " + e.getMessage());
        }
    }

    /**
     * Alareunan turva-alue (11.11.2026, 2. korjaus): paljonko WebView jää navigointipalkin (kolme nappia tai eleviiva)
     * alle, dp-yksikköinä. Mitataan näkymien todellisista paikoista, ei Capacitorin SystemBarsin CSS-muuttujasta eikä
     * env():stä, jotka antoivat Dev-käännöksessä 0 vaikka palkki peitti napit. JS: sabFix() -> --sab-native.
     */
    @PluginMethod
    public void insets(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                View decor = getActivity().getWindow().getDecorView();
                View web = getBridge().getWebView();
                float d = getContext().getResources().getDisplayMetrics().density;
                WindowInsetsCompat wi = ViewCompat.getRootWindowInsets(decor);
                Insets nav = wi != null ? wi.getInsets(WindowInsetsCompat.Type.navigationBars()) : Insets.NONE;
                Insets sys = wi != null ? wi.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()) : Insets.NONE;
                boolean ime = wi != null && wi.isVisible(WindowInsetsCompat.Type.ime());
                int[] dl = new int[2], wl = new int[2];
                decor.getLocationOnScreen(dl);
                web.getLocationOnScreen(wl);
                int decorBottom = dl[1] + decor.getHeight();
                int webBottom = wl[1] + web.getHeight();
                // Palkin yläreuna näytöllä = ikkunan alareuna - palkin korkeus; WebView sen alapuolella = peitto.
                int overlap = ime ? 0 : Math.max(0, webBottom - (decorBottom - sys.bottom));
                JSObject r = new JSObject();
                r.put("overlap", Math.round(overlap / d));
                r.put("navBottom", Math.round(nav.bottom / d));
                r.put("sysBottom", Math.round(sys.bottom / d));
                r.put("webBottom", Math.round(webBottom / d));
                r.put("decorBottom", Math.round(decorBottom / d));
                r.put("ime", ime);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Turva-alueen mittaus epäonnistui: " + e.getMessage());
            }
        });
    }

    /**
     * Haptiikkatesti (11.11.2026, Kehittäjä-näkymä): järjestelmän oma kosketuspalaute (View.performHapticFeedback),
     * vertailuksi Capacitor Hapticsin värinään. Noudattaa puhelimen "kosketuspalaute"-asetusta. type: tick | tap | confirm.
     * Palauttaa, hyväksyikö järjestelmä palautteen (false = asetus pois tai laite ei tue).
     */
    @PluginMethod
    public void feedback(PluginCall call) {
        String type = call.getString("type", "tick");
        getActivity().runOnUiThread(() -> {
            int c = HapticFeedbackConstants.CLOCK_TICK;
            if ("tap".equals(type)) c = HapticFeedbackConstants.VIRTUAL_KEY;
            else if ("confirm".equals(type)) c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
            boolean ok = getBridge().getWebView().performHapticFeedback(c);
            JSObject r = new JSObject();
            r.put("ok", ok);
            call.resolve(r);
        });
    }

    /* ── Androidin oma kevyt haptiikka (jatkoparannus päätökseen 127, 7.12.2026) ──────────────────────────
       Capacitor Haptics osaa vain kestoon perustuvan värinän (vibrate 30 ms = nykyinen). Uudemmissa puhelimissa on
       laitevalmistajan virittämät lyhyet "primitiivit" (VibrationEffect.Composition, Android 11+), jotka tuntuvat
       iPhonen tapaan tarkoilta napsahduksilta. JS (androidHaptics) kysyy tuen hapticCaps-kutsulla ja käyttää
       haptic-kutsua; tuen puuttuessa tai vanhassa käännöksessä (metodia ei ole) jää 30 ms värinä. */

    private Vibrator vibrator() {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = (VibratorManager) c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private static int primitiveId(String name) {
        if (Build.VERSION.SDK_INT < 30) return -1;
        if ("TICK".equals(name)) return VibrationEffect.Composition.PRIMITIVE_TICK;
        if ("CLICK".equals(name)) return VibrationEffect.Composition.PRIMITIVE_CLICK;
        if ("LOW_TICK".equals(name)) return Build.VERSION.SDK_INT >= 31 ? VibrationEffect.Composition.PRIMITIVE_LOW_TICK : -1;
        return -1;
    }

    private static int predefinedId(String name) {
        if ("TICK".equals(name)) return VibrationEffect.EFFECT_TICK;
        if ("CLICK".equals(name)) return VibrationEffect.EFFECT_CLICK;
        if ("HEAVY_CLICK".equals(name)) return VibrationEffect.EFFECT_HEAVY_CLICK;
        return -1;
    }

    /** Primitiivi tuettu: järjestelmä ilmoittaa tuen JA (Android 12+) primitiivin kesto > 0 ms (0 = ei toteutusta). */
    private boolean primitiveSupported(Vibrator v, int id) {
        if (v == null || id < 0 || Build.VERSION.SDK_INT < 30) return false;
        if (!v.areAllPrimitivesSupported(id)) return false;
        if (Build.VERSION.SDK_INT >= 31) {
            int[] d = v.getPrimitiveDurations(id);
            return d != null && d.length > 0 && d[0] > 0;
        }
        return true;
    }

    /** Laitteen haptiikkatuki: {sdk, model, hasVibrator, amplitude, primitives: {TICK, CLICK, LOW_TICK}, durations}. */
    @PluginMethod
    public void hapticCaps(PluginCall call) {
        try {
            Vibrator v = vibrator();
            JSObject r = new JSObject();
            r.put("sdk", Build.VERSION.SDK_INT);
            r.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            r.put("hasVibrator", v != null && v.hasVibrator());
            r.put("amplitude", v != null && v.hasAmplitudeControl());
            JSObject prim = new JSObject(), dur = new JSObject();
            for (String n : new String[]{"TICK", "CLICK", "LOW_TICK"}) {
                int id = primitiveId(n);
                prim.put(n, primitiveSupported(v, id));
                if (v != null && id >= 0 && Build.VERSION.SDK_INT >= 31) dur.put(n, v.getPrimitiveDurations(id)[0]);
            }
            r.put("primitives", prim);
            r.put("durations", dur);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Haptiikkatuen luku epäonnistui: " + e.getMessage());
        }
    }

    /**
     * Yksi haptinen palaute. kind: primitive (name TICK|CLICK|LOW_TICK, scale 0..1) | predefined (name TICK|CLICK|HEAVY_CLICK)
     * | oneShot (ms, amplitude 1..255; ilman voimakkuuden säätöä laitteen oletus). Palauttaa {ok}; ok false = ei tuettu.
     */
    @PluginMethod
    public void haptic(PluginCall call) {
        try {
            Vibrator v = vibrator();
            JSObject r = new JSObject();
            if (v == null || !v.hasVibrator()) { r.put("ok", false); call.resolve(r); return; }
            String kind = call.getString("kind", "primitive");
            String name = call.getString("name", "TICK");
            VibrationEffect e = null;
            if ("primitive".equals(kind)) {
                int id = primitiveId(name);
                if (primitiveSupported(v, id)) {
                    float scale = call.getFloat("scale", 1f);
                    e = VibrationEffect.startComposition().addPrimitive(id, Math.max(0f, Math.min(1f, scale))).compose();
                }
            } else if ("predefined".equals(kind) && Build.VERSION.SDK_INT >= 29) {
                int id = predefinedId(name);
                if (id >= 0) e = VibrationEffect.createPredefined(id);
            } else if ("oneShot".equals(kind)) {
                int ms = Math.max(1, Math.min(500, call.getInt("ms", 30)));
                int amp = call.getInt("amplitude", VibrationEffect.DEFAULT_AMPLITUDE);
                if (!v.hasAmplitudeControl() || amp < 1 || amp > 255) amp = VibrationEffect.DEFAULT_AMPLITUDE;
                e = VibrationEffect.createOneShot(ms, amp);
            }
            if (e != null) v.vibrate(e);
            r.put("ok", e != null);
            call.resolve(r);
        } catch (Exception ex) {
            call.reject("Haptinen palaute epäonnistui: " + ex.getMessage());
        }
    }
}
