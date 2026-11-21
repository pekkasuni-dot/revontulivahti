package fi.suni.auroraweather;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // Hälytyksen napautus suljetusta sovelluksesta (7.11.2026): Firebase-lisäosa käsittelee napautuksen vain
    // onNewIntentissa (sovellus jo käynnissä). Kylmäkäynnistyksessä sama aloitusintentti välitetään lisäosille
    // kerran (ei uudelleenluonnissa); lisäosa säilyttää tapahtuman, kunnes JS:n kuuntelija ottaa sen.
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Paikallinen lisäosa (päätös 39): sovelluksen asetussivu. Rekisteröinti ennen super.onCreatea (silta luodaan siinä).
        registerPlugin(AppSettingsPlugin.class);
        super.onCreate(savedInstanceState);
        // Julkaisutarkistus 2 kohta 4.18 / päätös 74 (22.11.2026): sovelluksen tekstikoko lukittu. WebView kasvattaa muuten
        // tekstin järjestelmän tekstikoon mukaan (130 %:lla kortien otsikot, pillerit ja kaavion asteikko leikkautuvat,
        // 200 %:lla tasovalikon rivit menevät päällekkäin; screenshots.mjs --states=tekstikoko-130,tekstikoko-200).
        lockTextZoom();
        Intent i = getIntent();
        if (savedInstanceState == null && bridge != null && i != null && i.getExtras() != null
            && i.getExtras().containsKey("google.message_id")) {
            bridge.onNewIntent(i);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        lockTextZoom();   // järjestelmän tekstikoon muutos sovelluksen ollessa taustalla
    }

    private void lockTextZoom() {
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().getSettings().setTextZoom(100);
    }
}
