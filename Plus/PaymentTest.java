package com.penny.dailyexpenses;
public class PaymentTest {
 public static void main(String[] args) {
  Payment p=Payment.parse("You have successfully sent Rs. 1,500 to Ali. Your remaining balance is Rs. 8,500.");
  assert p!=null && p.amount.equals("1500.00") && !p.incoming;
  p=Payment.parse("PKR 299.5 paid at Foodpanda. TID: 91234567");
  assert p.amount.equals("299.50") && p.category.equals("Food") && p.ref.equals("91234567");
  p=Payment.parse("Received Rs.600 from A");
  assert p.incoming;
  assert Payment.provider("8558")==0 && Payment.provider("Other")==-1;
  for(String s:new String[]{"OTP for Rs 20 paid","Rs. 60 sent failed","Payment successful. Balance Rs 120","Rs. 200 sent. PKR 30 received","Paid Rs 12.345","PKR 0 paid","You will be credited Rs 100","paid Rs. 100 pending","Get Rs. 300 when you have paid","Rs 2,00 sent","Paid Rs 300 or Rs 400","You have not paid Rs 500","Transfer initiated PKR 990","Received OTP 120000 for Rs 1000"})assert Payment.parse(s)==null:s;
  System.out.println("Parser checks passed");
 }
}
