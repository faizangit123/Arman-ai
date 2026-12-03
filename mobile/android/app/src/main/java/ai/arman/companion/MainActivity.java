package ai.arman.companion;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.widget.*;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public class MainActivity extends Activity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextView status;
    private EditText code, message;
    private Button action;
    private boolean visible, polling;
    private Secrets secrets;
    private String token() { return secrets.get(); }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved); secrets=new Secrets(getPreferences(MODE_PRIVATE));
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL); layout.setPadding(40,80,40,40);
        setContentView(layout);
        status = new TextView(this); layout.addView(status);
        status.setText("Arman · USB companion");
        code = new EditText(this); code.setHint("Desktop pairing code"); layout.addView(code);
        button(layout,"Pair device",()->request("pair",json("code",code.getText().toString().trim(),"label",Build.MODEL),
            reply->{try{secrets.put(reply.getString("token"));}catch(Exception e){status.setText("Could not store pairing securely.");return;}code.setText("");status.setText("Paired");}));
        message = new EditText(this); message.setHint("Text to share with Arman"); layout.addView(message);
        if(Intent.ACTION_SEND.equals(getIntent().getAction()))message.setText(getIntent().getStringExtra(Intent.EXTRA_TEXT));
        button(layout,"Save text in Arman",()->request("share",json("text",message.getText().toString()),reply->{message.setText("");status.setText("Saved in Phone notes");}));
        action = new Button(this); layout.addView(action); action.setVisibility(android.view.View.GONE);
        button(layout,"Forget pairing",()->{getPreferences(MODE_PRIVATE).edit().clear().apply();action.setVisibility(android.view.View.GONE);status.setText("Pairing forgotten");});
    }
    private void button(LinearLayout parent,String label,Runnable task) {
        Button b = new Button(this); b.setText(label); b.setOnClickListener(v->task.run()); parent.addView(b);
    }
    private JSONObject json(Object... values) {
        JSONObject obj=new JSONObject();
        try {for(int i=0;i<values.length;i+=2)obj.put((String)values[i],values[i+1]);}
        catch(Exception e){throw new IllegalArgumentException(e);}
        return obj;
    }
    interface Reply {void accept(JSONObject data);}
    private void request(String path,JSONObject body,Reply done) {
        final String credential=token();
        worker.execute(()->{
            HttpURLConnection http=null;
            try {
                http=(HttpURLConnection)new URL("http://127.0.0.1:8765/"+path).openConnection();
                http.setRequestMethod("POST");http.setConnectTimeout(4000);http.setReadTimeout(5000);
                http.setRequestProperty("Content-Type","application/json");
                if(!credential.isEmpty())http.setRequestProperty("Authorization","Bearer "+credential);
                http.setDoOutput(true);
                try(OutputStream out=http.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
                if(http.getResponseCode()/100!=2)throw new IOException("Desktop returned "+http.getResponseCode());
                StringBuilder text=new StringBuilder();
                try(BufferedReader r=new BufferedReader(new InputStreamReader(http.getInputStream(),StandardCharsets.UTF_8))){
                    String line;while((line=r.readLine())!=null)text.append(line);
                }
                JSONObject response=new JSONObject(text.toString());
                runOnUiThread(()->{if(!isDestroyed() && credential.equals(token()))done.accept(response);});
            } catch(Exception e){runOnUiThread(()->{if(!isDestroyed())status.setText("Check USB connection and pairing. "+e.getMessage());});}
            finally {if(http!=null)http.disconnect();if(path.equals("poll"))runOnUiThread(()->polling=false);}
        });
    }
    private final Runnable poll=new Runnable(){public void run(){
        if(!visible)return;
        if(!polling && !token().isEmpty() && action.getVisibility()!=android.view.View.VISIBLE){
            polling=true;
            int battery=((BatteryManager)getSystemService(BATTERY_SERVICE)).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
            request("poll",json("battery",battery>=0 && battery<=100?battery:-1),data->{
                JSONObject job=data.optJSONObject("job");if(job==null)return;
                String number=job.optString("destination"),kind=job.optString("kind"),body=job.optString("body");
                if(!number.matches("\\+[1-9][0-9]{6,14}"))return;
                action.setText((kind.equals("dial")?"Open dialer: ":"Open SMS: ")+number);
                status.setText(body);action.setVisibility(android.view.View.VISIBLE);
                action.setOnClickListener(v->{Intent i=kind.equals("dial")?new Intent(Intent.ACTION_DIAL,Uri.parse("tel:"+number)):
                  new Intent(Intent.ACTION_SENDTO,Uri.parse("smsto:"+number)).putExtra("sms_body",body);
                  if(i.resolveActivity(getPackageManager())!=null){startActivity(i);action.setVisibility(android.view.View.GONE);}
                  else status.setText("No compatible dialer or messaging application.");});
            });
        }
        handler.postDelayed(this,5000);
    }};
    @Override protected void onResume(){super.onResume();visible=true;handler.post(poll);}
    @Override protected void onPause(){visible=false;handler.removeCallbacks(poll);super.onPause();}
    @Override protected void onDestroy(){worker.shutdownNow();super.onDestroy();}
}
