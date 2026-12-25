package com.penny.dailyexpenses;
import org.json.*;
public class PurposeTest {
 public static void main(String[]args)throws Exception{
   String[] merchants={"Foodpanda","Bykea","Daraz","electricity","pharmacy","Netflix","COMSATS","Ali"};
   for(int i=0;i<merchants.length;i++)assert Payment.parse("You paid Rs. 150 to "+merchants[i]).category.equals(Purpose.CHOICES[i]):merchants[i];
   Payment p=Payment.parse("Money sent Rs. 50 to Ali. Reference number Raast-123456 Service fee Rs. 0");
   assert p.category.equals("Other")&&p.ref.equals("raast-123456")&&p.amount.equals("50.00");
   long t=System.currentTimeMillis();
   JSONObject db=new JSONObject().put("version",0).put("entries",new JSONArray()).put("queue",new JSONArray());
   JSONObject r=LedgerTest.row(t,"123456").put("category","Other");
   String id=Ledger.post(db,r,true).getString("id");
   assert Purpose.update(db,id,"Transport",null);
   assert Purpose.update(db,id,"Food","Dinner with friends");
   db=new JSONObject(db.toString());
   assert Purpose.find(db,id).getString("description").endsWith("Dinner with friends");
   assert Purpose.find(db,id).getString("category").equals("Food");
   assert !Purpose.update(db,id,"invalid",null);
   assert !Purpose.update(db,"alert:missing","Food",null);
   assert db.getLong("version")==3 && Ledger.total(db.getJSONArray("entries"),Ledger.day(t))==50045;
   System.out.println("All categories, purpose changes, reference, custom note, persistence, unchanged totals passed.");
 }
}
