package br.su.videomaker;

import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

// Videomaker da Su (versão Duet)
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Botão "voltar" do Android: avisa a tela (fecha a janelinha aberta ou volta um passo).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null) { moveTaskToBack(true); return; }
                getBridge().getWebView().evaluateJavascript(
                    "(window.voltarUmPasso && window.voltarUmPasso()) ? 'sim' : 'nao'",
                    resposta -> { if (!"\"sim\"".equals(resposta)) moveTaskToBack(true); });
            }
        });
    }
}
