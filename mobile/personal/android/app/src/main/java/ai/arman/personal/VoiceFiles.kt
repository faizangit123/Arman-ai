package ai.arman.personal

import android.content.Context
import android.net.Uri
import android.provider.DocumentsContract as Docs
import android.graphics.pdf.PdfDocument
import android.graphics.Paint
import android.text.TextPaint
import android.text.Layout
import android.text.StaticLayout
import android.util.Xml
import java.io.ByteArrayOutputStream
import java.util.zip.ZipOutputStream
import java.util.zip.ZipEntry

/** All operations stay below a user-selected Storage Access Framework tree. */
internal class VoiceFiles(val ctx:Context,val tree:Uri){
    private val resolver=ctx.contentResolver
    private val dir=Docs.Document.MIME_TYPE_DIR
    data class Entry(val id:String,val name:String,val type:String)
    private fun doc(id:String)=Docs.buildDocumentUriUsingTree(tree,id)
    private val root=Entry(Docs.getTreeDocumentId(tree),"Workspace",dir)
    private fun find(name:String,folder:Boolean):Entry{
        if(folder&&name.equals("Workspace",true))return root
        require(name.isNotBlank()&&name.length<=140)
        val search=ArrayDeque<Entry>();search.add(root)
        val seen=hashSetOf<String>()
        var match:Entry?=null
        var count=0
        while(search.isNotEmpty()){
            val cur=search.removeFirst()
            if(!seen.add(cur.id))continue
            check(seen.size<=160){"Too many folders. Choose a smaller workspace."}
            for(f in children(cur)){
                check(++count<=6000){"Too many files. Choose a smaller workspace."}
                if(f.type==dir)search.add(f)
                if((f.type==dir)==folder && f.name.equals(name,true)){
                    check(match==null){"More than one match. Choose a narrower workspace."}
                    match=f
                }
            }
        }
        return match?:error("I couldn't find that name in the selected workspace.")
    }
    private fun safe(s:String):String{
        require(s.isNotBlank() && s.length<=110 && s!="." && s!=".." && s.none{it in "/\\:*?\"<>|"||it.code<32}){"Choose a plain file or folder name."}
        return s
    }
    /** Make a separate copy. Reject formats whose essential semantics could be lost. */
    private fun revise(source:String,edit:String):ByteArray{
        val original=find(source,false)
        return checkNotNull(resolver.openInputStream(doc(original.id))).use { input ->
            OfficeArchive.revise(source,edit,input)
        }
    }
    private fun pdf(text:String):ByteArray{
        val bytes=ByteArrayOutputStream()
        val paint=TextPaint(Paint.ANTI_ALIAS_FLAG).apply{textSize=13f}
        val layout=StaticLayout.Builder.obtain(text,0,text.length,paint,503).setLineSpacing(4f,1f).build()
        val pdf=PdfDocument()
        try{
            var line=0;var page=1
            while(line<layout.lineCount){
                val start=layout.getLineTop(line)
                var last=line
                while(last+1<layout.lineCount && layout.getLineBottom(last+1)-start<=746)last++
                val p=pdf.startPage(PdfDocument.PageInfo.Builder(595,842,page++).create())
                p.canvas.translate(46f,48f-start)
                p.canvas.clipRect(0,start,503,layout.getLineBottom(last))
                layout.draw(p.canvas);pdf.finishPage(p);line=last+1
            }
            pdf.writeTo(bytes)
        }finally{pdf.close()}
        return bytes.toByteArray()
    }
    private fun children(parent:Entry):List<Entry>{
        val path=Docs.buildChildDocumentsUriUsingTree(tree,parent.id)
        val cols=arrayOf(Docs.Document.COLUMN_DOCUMENT_ID,Docs.Document.COLUMN_DISPLAY_NAME,Docs.Document.COLUMN_MIME_TYPE)
        val entries=mutableListOf<Entry>()
        val rows=resolver.query(path,cols,null,null,null)?:error("Unable to check this folder.")
        rows.use { c ->
            check(!c.extras.getBoolean(Docs.EXTRA_LOADING,false) && c.extras.getString(Docs.EXTRA_ERROR)==null){
                "The provider hasn't finished listing this folder. Try again later."
            }
            while(c.moveToNext()){
                check(entries.size<6000){"Too many entries. Choose a smaller folder."}
                entries.add(Entry(c.getString(0),c.getString(1)?:"",c.getString(2)?:""))
            }
        }
        return entries
    }

    // A combined create-and-save instruction is scoped to a direct child.
    // An unrelated, same-named subfolder deeper in the tree is never selected.
    private fun destination(label:String):Entry {
        val name=safe(label.trim())
        val matches=children(root).filter{it.name.equals(name,true)}
        if(matches.isNotEmpty()){
            require(matches.size==1 && matches.single().type==dir){"Choose another folder name or a narrower workspace."}
            return matches.single()
        }
        val created=Docs.createDocument(resolver,doc(root.id),dir,name)?:error("I couldn't create this folder.")
        val id=Docs.getDocumentId(created)
        return children(root).singleOrNull{it.id==id && it.type==dir && it.name.equals(name,true)}
            ?:error("Check the newly created folder. I couldn't verify its name, so I didn't save the file.")
    }

    private fun digest(bytes:ByteArray)=android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP)
    private fun checkCopy(id:String,expected:String){
        val sha=java.security.MessageDigest.getInstance("SHA-256")
        checkNotNull(resolver.openInputStream(doc(id))).use { stream ->
            val buffer=ByteArray(16384)
            var total=0
            while(true){
                val n=stream.read(buffer)
                if(n<0)break
                total+=n
                check(n>0 && total<=16*1024*1024){"I couldn't verify this copy. Open it by name instead."}
                sha.update(buffer,0,n)
            }
        }
        check(digest(sha.digest())==expected){"This copy changed since I saved it. Open it by name to review the current version."}
    }

    fun openIntent(name:String, folder:Boolean, savedId:String?=null, expected:String=""): Pair<android.content.Intent,String> {
        val item=if(savedId==null)find(name,folder) else {
            checkCopy(savedId,expected)
            val cursor=resolver.query(doc(savedId),arrayOf(Docs.Document.COLUMN_DISPLAY_NAME,Docs.Document.COLUMN_MIME_TYPE),null,null,null)
            cursor?.use { c ->
                if(c.moveToFirst() && c.getString(0)==name && c.getString(1)!=dir)
                    Entry(savedId,name,c.getString(1)) else null
            }?:error("The saved copy is no longer available here. Check the file name or choose your workspace again.")
        }
        val intent=android.content.Intent(android.content.Intent.ACTION_VIEW)
            .setDataAndType(doc(item.id),item.type)
            .addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION or android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        return intent to item.name
    }
    fun run(request:String,name:String,folder:String,text:String):Any{
        val create=request.startsWith("create-and-save:")
        val verified=create || request.startsWith("verified:")
        val action=if(verified)request.substringAfter(':') else request
        require(action in listOf("mkdir","save")||action.startsWith("revise:"))
        if(action=="mkdir"){
            val parent=find(folder,true)
            val requested=safe(name)
            val before=children(parent)
            require(before.none{it.name.equals(requested,true)}){"An item with this name already exists."}
            val created=Docs.createDocument(resolver,doc(parent.id),dir,requested)?:error("The folder could not be created.")
            val id=Docs.getDocumentId(created)
            check(id.isNotBlank()&&before.none{it.id==id})
            val added=children(parent).singleOrNull{it.name.equals(requested,true)}
            check(added!=null&&added.type==dir&&added.id==id){"Folder identity could not be verified."}
            return com.facebook.react.bridge.Arguments.createMap().apply {
                putString("kind","mkdir")
                putString("id",id)
                putString("name",added.name)
            }
        }
        require(text.length in 1..60000 && text.none{it.code<32 && it !in "\r\n\t"}){"The text is empty, too long or contains control characters."}
        val ext=name.substringAfterLast('.')
        val mime=when(ext){"docx"->"application/vnd.openxmlformats-officedocument.wordprocessingml.document";"xlsx"->"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";"pdf"->"application/pdf";"txt"->"text/plain";else->error("Unsupported file type.")}
        val bytes=if(action.startsWith("revise:")){
            val source=action.substringAfter(':')
            require(source.endsWith("."+ext,true)&&!name.equals(source,true))
            revise(source,text)
        }else when(ext){"pdf"->pdf(text);"txt"->text.toByteArray();else->OfficeArchive.create(text,ext=="xlsx")}
        safe(name)
        val parent=if(create)destination(folder) else find(folder,true)
        val parentUri=doc(parent.id)
        val parentName=display(parentUri)
        val before=children(parent)
        val taken=before.mapTo(hashSetOf()){it.name.lowercase()}
        var available=name
        var version=2
        while(available.lowercase() in taken){
            available=safe(name.substringBeforeLast('.')+" ($version)."+ext)
            version++
        }
        val created=Docs.createDocument(resolver,parentUri,mime,available)?:error("The document could not be created.")
        try{
            val id=Docs.getDocumentId(created)
            check(before.none{it.id==id} && display(created).lowercase() !in taken)
            checkNotNull(resolver.openOutputStream(created)).use{it.write(bytes)}
            checkNotNull(resolver.openInputStream(created)).use{input->
                val buf=ByteArray(16384);var offset=0
                while(offset<bytes.size){
                    val read=input.read(buf);check(read>0&&offset+read<=bytes.size)
                    for(i in 0 until read)check(buf[i]==bytes[offset+i])
                    offset+=read
                }
                check(input.read()==-1)
            }
            val title=display(created)
            check(title.isNotBlank() && title.endsWith("."+ext,true) && title.lowercase() !in taken)
            check(children(parent).singleOrNull{it.id==id && it.name==title && it.type!=dir}!=null)
            if(!verified)return title
            return com.facebook.react.bridge.Arguments.createMap().apply {
                putString("name",title)
                putString("folder",parentName)
                putString("id",id)
                putString("checksum",digest(java.security.MessageDigest.getInstance("SHA-256").digest(bytes)))
            }
        }catch(e:Exception){error("I couldn't verify the new file. Check the folder before saving again.")}
    }
    private fun display(uri:Uri):String{
        resolver.query(uri,arrayOf(Docs.Document.COLUMN_DISPLAY_NAME),null,null,null)?.use{if(it.moveToFirst())return it.getString(0)}
        error("I couldn't verify the new name. Check your folder.")
    }
}
