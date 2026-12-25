package com.penny.dailyexpenses;
import org.json.*;
public class LedgerTest {
 static JSONObject row(long time,String ref)throws Exception{
    return new JSONObject().put("provider","JazzCash").put("id",""+time).put("amount","500.45")
      .put("time",time).put("ref",ref).put("category","Food").put("incoming",false).put("sms",false);
 }
 public static void main(String[] args)throws Exception{
   long t=System.currentTimeMillis();
   JSONObject db=new JSONObject().put("version",0).put("entries",new JSONArray()).put("queue",new JSONArray());
   db.getJSONArray("entries").put(new JSONObject().put("type","expense").put("date",Ledger.day(t)).put("amount",750));
   assert Ledger.post(db,row(t,"123456"),true)!=null;
   db=new JSONObject(db.toString());
   assert Ledger.total(db.getJSONArray("entries"),Ledger.day(t))==125045;
   assert Ledger.post(db,row(t+500,"123456").put("sms",true),true)==null;
   assert Ledger.post(db,row(t+900,"").put("sms",true),true)==null;
   assert Ledger.post(db,row(t+1200,"").put("incoming",true),true)==null;
   assert Ledger.post(db,row(t+1800,"").put("amount","765.95"),false)==null;
   assert db.getLong("version")==1 && db.getJSONArray("entries").length()==2;
   assert db.getJSONArray("queue").length()==4;
   assert Ledger.post(db,row(t+1200000,"666666"),true)!=null;
   System.out.println("Ledger persistence roundtrip, totals, duplicate, repeated payment, income, disabled mode passed");
 }
}
