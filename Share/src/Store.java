package com.penny.dailyexpenses;
import android.content.Context;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

final class Store {
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getFilesDir(),"wallet.json"));}
    static JSONObject read(Context c)throws Exception{
        try{return new JSONObject(new String(file(c).readFully(),StandardCharsets.UTF_8));}
        catch(FileNotFoundException ex){
            if(file(c).getBaseFile().exists())throw ex;
            return new JSONObject().put("version",0).put("entries",new JSONArray()).put("queue",new JSONArray());
        }
    }
    static void write(Context c,JSONObject db)throws Exception{
        AtomicFile f=file(c);
        FileOutputStream out=f.startWrite();
        try{out.write(db.toString().getBytes(StandardCharsets.UTF_8));out.getFD().sync();f.finishWrite(out);}
        catch(Exception ex){f.failWrite(out);throw ex;}
    }
}
