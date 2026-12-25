package com.penny.dailyexpenses;
import org.json.*;
import java.util.Arrays;

final class Purpose {
    static final String[] CHOICES={"Food","Transport","Shopping","Bills","Health","Entertainment","Education","Other"};
    static JSONObject find(JSONObject db,String id)throws JSONException{
        JSONArray entries=db.getJSONArray("entries");
        for(int i=entries.length()-1;i>=0;i--){
            JSONObject e=entries.getJSONObject(i);
            if(e.getString("id").equals(id)&&"expense".equals(e.getString("type")))return e;
        }
        return null;
    }
    static boolean update(JSONObject db,String id,String category,String note)throws JSONException{
        if(id==null||!id.startsWith("alert:")||!Arrays.asList(CHOICES).contains(category))return false;
        JSONObject e=find(db,id);
        if(e==null)return false;
        if(note!=null){
            note=note.trim();
            if(note.length()>80)return false;
            e.put("purpose",note);
            e.put("description",e.optString("provider","Wallet")+" · "+(note.isEmpty()?category:note));
        }else if(e.optString("purpose","").isEmpty()&&!e.optBoolean("manualDescription")){
            e.put("description",e.optString("provider","Wallet")+" · "+category);
        }
        e.put("category",category);
        db.put("version",db.getLong("version")+1);
        return true;
    }
}
