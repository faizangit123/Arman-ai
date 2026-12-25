package ai.arman.personal

import java.io.ByteArrayOutputStream
import java.util.zip.ZipOutputStream
import java.util.zip.ZipEntry

/** Shared writer for local Office documents. User values are never formulas. */
internal object OfficeArchive {
    /** Edit in memory. Never request a writable handle for the original. */
    fun revise(source:String,edit:String,input:java.io.InputStream):ByteArray{
        require(edit.isNotBlank() && edit.length<=60000 && edit.none{it.code<32 && it !in "\r\n\t"})
        require(Charsets.UTF_8.newEncoder().canEncode(edit))
        val excel=source.endsWith(".xlsx",true)
        require(excel||source.endsWith(".docx",true))
        val limit=8*1024*1024
        val parts=linkedMapOf<String,ByteArray>()
        var size=0
        java.util.zip.ZipInputStream(input.buffered()).use{zip->
            while(true){
                val e=zip.nextEntry?:break
                val path=e.name
                require(path.length<256 && !path.startsWith("/") && !path.contains("..") && !path.contains("\\") && !parts.containsKey(path))
                require(parts.size<256 && e.size<=limit && !Regex("vbaProject|_xmlsignatures|embeddings/|externalLinks/|activeX/|calcChain",RegexOption.IGNORE_CASE).containsMatchIn(path)){"This file needs its original editor."}
                val buffer=ByteArray(16384)
                val bytes=ByteArrayOutputStream()
                while(true){
                    val n=zip.read(buffer)
                    if(n<0)break
                    size+=n
                    require(size<=limit){"Choose a smaller document."}
                    bytes.write(buffer,0,n)
                }
                parts[path]=bytes.toByteArray()
            }
        }
        require(parts.containsKey("[Content_Types].xml")&&parts.containsKey("_rels/.rels"))
        fun xml(path:String):org.w3c.dom.Document{
            val bytes=requireNotNull(parts[path]){"This file layout needs its original editor."}
            require(bytes.size<=1500000)
            val sourceText=bytes.toString(Charsets.UTF_8)
            require(!sourceText.contains('\u0000')&&!sourceText.contains('\uFFFD')&&!sourceText.contains("<!DOCTYPE",true)&&!sourceText.contains("<!ENTITY",true))
            val builder=javax.xml.parsers.DocumentBuilderFactory.newInstance().apply{isNamespaceAware=true;isExpandEntityReferences=false}.newDocumentBuilder()
            builder.setEntityResolver { _,_ -> throw IllegalArgumentException("External definitions are unsupported.") }
            return builder.parse(org.xml.sax.InputSource(java.io.StringReader(sourceText)))
        }
        require(!parts.getValue("[Content_Types].xml").toString(Charsets.UTF_8).contains("macroEnabled",true))
        val part=if(excel)"xl/worksheets/sheet1.xml" else "word/document.xml"
        val data=xml(part)
        val ns=data.documentElement.namespaceURI
        fun tags(tag:String)=data.getElementsByTagNameNS(ns,tag)
        fun el(tag:String)=data.createElementNS(ns,if(excel)tag else "w:"+tag)
        fun text(value:String)=el("t").apply{
            setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve")
            textContent=value
        }
        if(excel){
            require(ns=="http://schemas.openxmlformats.org/spreadsheetml/2006/main")
            val workbook=xml("xl/workbook.xml")
            require(workbook.getElementsByTagNameNS(ns,"workbookProtection").length==0 &&
                tags("sheetProtection").length==0){"This workbook is protected. Use its original editor."}
            require(workbook.getElementsByTagNameNS(ns,"sheet").length==1&&
                listOf("f","sheetProtection","mergeCell","tableParts","pivotTableParts").none{tags(it).length>0}){"Use a single sheet without formulas, tables, merges or protection."}
            val address=edit.substringBefore('\n')
            val value=edit.substringAfter('\n',"")
            require(address.matches(Regex("[A-Z]{1,3}[1-9][0-9]{0,6}"))&&value.isNotBlank()&&value.length<=2000)
            val cells=tags("c")
            val cell=(0 until cells.length).asSequence().map{cells.item(it) as org.w3c.dom.Element}
                .singleOrNull{it.getAttribute("r")==address}?:error("Choose an existing cell on the sheet.")
            while(cell.hasChildNodes())cell.removeChild(cell.firstChild)
            if(value.matches(Regex("-?(0|[1-9][0-9]{0,11})(\\.[0-9]+)?"))){
                cell.setAttribute("t","n");cell.appendChild(el("v").apply{textContent=value})
            }else{
                cell.setAttribute("t","inlineStr")
                cell.appendChild(el("is").apply{appendChild(text(value))})
            }
        }else{
            require(ns=="http://schemas.openxmlformats.org/wordprocessingml/2006/main")
            require("word/settings.xml" !in parts||xml("word/settings.xml").getElementsByTagNameNS(ns,"documentProtection").length==0){"Open protected documents in Word."}
            val body=checkNotNull(tags("body").item(0))
            val section=(0 until body.childNodes.length).map{body.childNodes.item(it)}.firstOrNull{it.localName=="sectPr"}
            for(line in edit.lines()){
                val p=el("p");p.appendChild(el("r")).appendChild(text(line));body.insertBefore(p,section)
            }
        }
        val rewritten=ByteArrayOutputStream()
        javax.xml.transform.TransformerFactory.newInstance().newTransformer().transform(
            javax.xml.transform.dom.DOMSource(data),javax.xml.transform.stream.StreamResult(rewritten))
        parts[part]=rewritten.toByteArray()
        val result=ByteArrayOutputStream()
        ZipOutputStream(result).use{zip->for((path,bytes)in parts){
            zip.putNextEntry(ZipEntry(path));zip.write(bytes);zip.closeEntry()
        }}
        return result.toByteArray()
    }

    fun create(text:String,excel:Boolean):ByteArray{
        val output=ByteArrayOutputStream()
        val rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
        val sheet="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
        val packageRel="http://schemas.openxmlformats.org/package/2006/relationships"
        val main=if(excel)"xl/workbook.xml" else "word/document.xml"
        fun escape(s:String):String{
            require(s.none { it.code<32 && it!='\n' && it!='\t' && it!='\r' }){"Remove unsupported control characters."}
            // UTF-8 encoding silently substitutes lone surrogates.
            // Reject unrepresentable edits before any file is written.
            var i=0
            while(i<s.length){
                val cp=Character.codePointAt(s,i)
                require(cp !in 0xD800..0xDFFF && cp!=0xFFFE && cp!=0xFFFF){"Invalid document character."}
                i+=Character.charCount(cp)
            }
            return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")
                .replace("\"","&quot;").replace("'","&apos;")
        }
        ZipOutputStream(output).use{zip->
            fun put(path:String,t:String){
                zip.putNextEntry(ZipEntry(path))
                zip.write(("<?xml version=\"1.0\" encoding=\"UTF-8\"?>"+t).toByteArray())
                zip.closeEntry()
            }
            val ext=if(excel)"spreadsheetml.sheet" else "wordprocessingml.document"
            val types=if(excel)"<Override PartName='/xl/worksheets/sheet1.xml' ContentType='application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'/>" else ""
            put("[Content_Types].xml","<Types xmlns='http://schemas.openxmlformats.org/package/2006/content-types'><Default Extension='rels' ContentType='application/vnd.openxmlformats-package.relationships+xml'/><Default Extension='xml' ContentType='application/xml'/><Override PartName='/$main' ContentType='application/vnd.openxmlformats-officedocument.$ext.main+xml'/>$types</Types>")
            put("_rels/.rels","<Relationships xmlns='$packageRel'><Relationship Id='rId1' Type='$rel/officeDocument' Target='$main'/></Relationships>")
            if(excel){
                put(main,"<workbook xmlns='$sheet' xmlns:r='$rel'><sheets><sheet name='Data' sheetId='1' r:id='rId1'/></sheets></workbook>")
                put("xl/_rels/workbook.xml.rels","<Relationships xmlns='$packageRel'><Relationship Id='rId1' Type='$rel/worksheet' Target='worksheets/sheet1.xml'/></Relationships>")
                val numeric=Regex("-?(0|[1-9][0-9]{0,11})(\\.[0-9]+)?")
                val escapedCode=Regex("_(?=[xX][a-fA-F0-9]{4}_)")
                val rows=text.lines().mapIndexed{r,line->
                    val values=line.split('\t')
                    require(values.size<=26 && r<500){"Use at most 26 columns and 500 rows."}
                    val cells=values.mapIndexed{col,raw->
                        val ref=('A'+col).toString()+(r+1)
                        require(raw.length<=32767){"Cell text exceeds the workbook limit."}
                        // Keep high precision identifiers and decimals
                        // literal. A spreadsheet would round them silently.
                        val digits=raw.filter { it.isDigit() }
                        if(numeric.matches(raw)&&digits.length<=15)"<c r='$ref'><v>$raw</v></c>"
                        else {
                            val literal=escapedCode.replace(raw,"_x005F_")
                            "<c r='$ref' t='inlineStr'><is><t xml:space='preserve'>"+escape(literal)+"</t></is></c>"
                        }
                    }.joinToString("")
                    "<row r='${r+1}'>$cells</row>"
                }.joinToString("")
                put("xl/worksheets/sheet1.xml","<worksheet xmlns='$sheet'><sheetData>$rows</sheetData></worksheet>")
            }else{
                val body=text.lines().joinToString(""){"<w:p><w:r><w:t xml:space='preserve'>"+escape(it)+"</w:t></w:r></w:p>"}
                put(main,"<w:document xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><w:body>$body</w:body></w:document>")
            }
        }
        return output.toByteArray()
    }
}
