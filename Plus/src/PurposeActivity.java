package com.penny.dailyexpenses;
import android.app.*;
import android.os.Bundle;
import android.widget.*;
import android.text.InputFilter;
import org.json.*;
import java.util.Arrays;

public class PurposeActivity extends Activity {
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        try{
            String id=getIntent().getStringExtra("entry");
            boolean demo="test".equals(id);
            JSONObject row;
            if(demo)row=new JSONObject().put("category","Other");
            else synchronized(Store.class){row=Purpose.find(Store.read(this),id);}
            if(row==null){finish();return;}
            LinearLayout box=new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            int gap=(int)(16*getResources().getDisplayMetrics().density);
            box.setPadding(gap,gap,gap,gap);
            TextView title=new TextView(this);
            title.setTextSize(19);
            title.setText(demo?"Test · No money will be recorded":Receipts.money(Ledger.cents(row))+" · "+row.optString("provider"));
            box.addView(title);
            TextView label=new TextView(this);label.setText("What was this payment for?");label.setPadding(0,gap,0,0);box.addView(label);
            Spinner choices=new Spinner(this);
            choices.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,Purpose.CHOICES));
            choices.setSelection(Math.max(0,Arrays.asList(Purpose.CHOICES).indexOf(row.getString("category"))));
            box.addView(choices);
            EditText note=new EditText(this);note.setHint("Optional note, e.g. lunch with friends");
            note.setFilters(new InputFilter[]{new InputFilter.LengthFilter(80)});
            note.setText(row.optString("purpose",""));box.addView(note);
            Button save=new Button(this);save.setText(demo?"Try selection":"Save purpose");
            save.setOnClickListener(v->{if(PurposeReceiver.save(this,getIntent(),choices.getSelectedItem().toString(),note.getText().toString()))finish();});
            box.addView(save);setContentView(box);
        }catch(Exception e){finish();}
    }
}
