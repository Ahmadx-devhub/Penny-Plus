package com.penny.dailyexpenses;

import java.util.Locale;
import java.util.regex.*;

final class Payment {
    static final String[] NAMES={"JazzCash","Easypaisa","SadaPay","NayaPay","HBL","Meezan","UBL"};
    static final String[] APPS={"com.techlogix.mobilinkcustomer","pk.com.telenor.phoenix","com.sadapay.app","com.nayapay.app"};
    static final Pattern BLOCK=Pattern.compile("\\b(otp|pin|mpin|passcode|password|code|verification|verify|one.time|failed|failure|unsuccessful|declined|pending|request\\w*|rejected|reversal|reversed|refunded|refund|cashback|offer|win|reward\\w*|up to|could|would|will|not|cancel\\w*|scheduled|attempt\\w*|due|insufficient|processing|initiated|authorize|confirm|if you|get|earn)\\b|https?://");
    static final Pattern MONEY=Pattern.compile("(?<![a-z])(?:pkr|rs\\.?|rupees)\\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,10})(?:\\.([0-9]{1,2}))?(?![0-9a-z]|[.,][0-9])");
    static final Pattern OUT=Pattern.compile("\\b(sent|paid|debited|spent|transferred|withdrawn|purchased)\\b|\\b(payment|purchase|transfer) (?:was |is )?successful\\b|\\bsuccessful (?:payment|purchase|transfer)\\b");
    static final Pattern IN=Pattern.compile("\\b(received|credited|deposited)\\b");
    static final Pattern REF=Pattern.compile("\\b(?:tid|txn(?: id)?|transaction id|ref(?:erence)?(?: number| no| id)?)\\s*[.:#-]*\\s*([a-z0-9-]{6,40})\\b");
    String amount,ref="",category="Other";
    boolean incoming;
    static int provider(String title){
        String s=title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]","");
        if(s.equals("8558"))return 0;
        if(s.equals("3737"))return 1;
        for(int i=0;i<NAMES.length;i++)if(s.equals(NAMES[i].toLowerCase(Locale.ROOT))||s.equals(NAMES[i].toLowerCase(Locale.ROOT)+"bank"))return i;
        return -1;
    }
    static Payment parse(String raw){
        if(raw==null||raw.length()>2000)return null;
        String s=raw.toLowerCase(Locale.ROOT).replaceAll("\\s+"," ").trim();
        if(BLOCK.matcher(s).find())return null;
        s=s.split("\\b(?:balance|bal|fee|charges|available balance|remaining balance)\\b",2)[0];
        Matcher m=MONEY.matcher(s);
        if(!m.find())return null;
        Payment p=new Payment();
        p.amount=m.group(1).replace(",","")+"."+(m.group(2)==null?"00":(m.group(2)+"0").substring(0,2));
        if(p.amount.length()>13||Double.parseDouble(p.amount)<=0||m.find())return null;
        p.incoming=IN.matcher(s).find();
        if(OUT.matcher(s).find()==p.incoming)return null;
        Matcher ref=REF.matcher(raw.toLowerCase(Locale.ROOT));
        if(ref.find()&&ref.group(1).matches(".*\\d.*"))p.ref=ref.group(1);
        if(p.incoming)p.category="Income";
        else if(s.matches(".*\\b(foodpanda|restaurant|cafe|pizza|kfc|mcdonalds|bakery|lunch|dinner|breakfast|burger|biryani|canteen|coffee)\\b.*"))p.category="Food";
        else if(s.matches(".*\\b(bykea|indrive|careem|fuel|petrol|yango|uber|taxi|metrobus)\\b.*"))p.category="Transport";
        else if(s.matches(".*\\b(bill|electricity|internet|topup|recharge)\\b.*"))p.category="Bills";
        else if(s.matches(".*\\b(daraz|shopping|store)\\b.*"))p.category="Shopping";
        else if(s.matches(".*\\b(pharmacy|hospital|clinic|medical)\\b.*"))p.category="Health";
        else if(s.matches(".*\\b(university|school|college|tuition|comsats)\\b.*"))p.category="Education";
        else if(s.matches(".*\\b(netflix|spotify|cinema)\\b.*"))p.category="Entertainment";
        return p;
    }
}
