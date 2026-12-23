package ai.arman.personal

import java.io.ByteArrayOutputStream
import java.util.zip.ZipOutputStream
import java.util.zip.ZipEntry

/** Shared writer for local Office documents. User values are never formulas. */
internal object OfficeArchive {
    fun create(text:String,excel:Boolean):ByteArray{
        val output=ByteArrayOutputStream()
        val rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
        val sheet="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
        val packageRel="http://schemas.openxmlformats.org/package/2006/relationships"
        val main=if(excel)"xl/workbook.xml" else "word/document.xml"
        fun escape(s:String):String{
            require(s.none { it.code<32 && it!='\n' && it!='\t' && it!='\r' }){"Remove unsupported control characters."}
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
                val rows=text.lines().mapIndexed{r,line->
                    val values=line.split('\t')
                    require(values.size<=26 && r<500){"Use at most 26 columns and 500 rows."}
                    val cells=values.mapIndexed{col,raw->
                        val ref=('A'+col).toString()+(r+1)
                        if(raw.matches(Regex("-?(0|[1-9][0-9]{0,11})(\\.[0-9]+)?")))"<c r='$ref'><v>$raw</v></c>"
                        else "<c r='$ref' t='inlineStr'><is><t xml:space='preserve'>"+escape(raw)+"</t></is></c>"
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
