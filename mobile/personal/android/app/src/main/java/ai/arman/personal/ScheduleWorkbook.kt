package ai.arman.personal

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.CalendarContract.Instances
import android.provider.MediaStore
import android.util.Xml
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import java.text.DateFormat
import java.util.Calendar
import java.util.Date
import java.util.TimeZone
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

private const val mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
private const val sheetNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
private const val relNs = "http://schemas.openxmlformats.org/package/2006/relationships"
private const val docRel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

class ScheduleWorkbook(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "ScheduleWorkbook"

    private fun meetings(period: String): List<List<String>> {
        val start = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            if (period == "tomorrow") add(Calendar.DATE, 1)
        }
        val end = (start.clone() as Calendar).apply { add(Calendar.DATE, if (period == "week") 7 else 1) }
        val uri = Instances.CONTENT_URI.buildUpon().also {
            ContentUris.appendId(it, start.timeInMillis); ContentUris.appendId(it, end.timeInMillis)
        }.build()
        val fields = arrayOf(Instances.TITLE, Instances.BEGIN, Instances.END, Instances.EVENT_LOCATION, Instances.ALL_DAY)
        val rows = mutableListOf(listOf("Meeting", "Starts", "Ends", "Location"))
        val local = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT)
        val day = DateFormat.getDateInstance(DateFormat.MEDIUM).apply { timeZone = TimeZone.getTimeZone("UTC") }
        val cursor = ctx.contentResolver.query(uri, fields, "visible=1 AND (eventStatus IS NULL OR eventStatus!=2)", null, "begin ASC")
            ?: throw IllegalStateException("Android could not read your calendar.")
        cursor.use {
            while (it.moveToNext()) {
                check(rows.size <= 5000) { "Too many meetings to export. Choose a single day." }
                val allDay = it.getInt(4) == 1
                val format = if (allDay) day else local
                rows.add(listOf(it.getString(0) ?: "Untitled", format.format(Date(it.getLong(1))),
                    format.format(Date(it.getLong(2) - if (allDay) 1 else 0)), it.getString(3) ?: ""))
            }
        }
        return rows
    }

    private fun workbook(rows: List<List<String>>): ByteArray {
        val bytes = ByteArrayOutputStream()
        ZipOutputStream(bytes).use { zip ->
            fun part(name: String, xml: String) {
                zip.putNextEntry(ZipEntry(name)); zip.write(xml.toByteArray(Charsets.UTF_8)); zip.closeEntry()
            }
            part("[Content_Types].xml", """<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>""")
            part("_rels/.rels", """<Relationships xmlns="$relNs"><Relationship Id="rId1" Type="$docRel/officeDocument" Target="xl/workbook.xml"/></Relationships>""")
            part("xl/workbook.xml", """<workbook xmlns="$sheetNs" xmlns:r="$docRel"><sheets><sheet name="Schedule" sheetId="1" r:id="rId1"/></sheets></workbook>""")
            part("xl/_rels/workbook.xml.rels", """<Relationships xmlns="$relNs"><Relationship Id="rId1" Type="$docRel/worksheet" Target="worksheets/sheet1.xml"/></Relationships>""")
            zip.putNextEntry(ZipEntry("xl/worksheets/sheet1.xml"))
            val xml = Xml.newSerializer()
            xml.setOutput(zip, "UTF-8"); xml.startDocument("UTF-8", true)
            xml.startTag(null, "worksheet").attribute(null, "xmlns", sheetNs)
            xml.startTag(null, "cols").startTag(null, "col").attribute(null,"min","1").attribute(null,"max","4")
                .attribute(null,"width","30").attribute(null,"customWidth","1").endTag(null,"col").endTag(null,"cols")
            xml.startTag(null, "sheetData")
            rows.forEachIndexed { index, row ->
                xml.startTag(null, "row").attribute(null, "r", (index + 1).toString())
                row.forEachIndexed { col, value ->
                    xml.startTag(null, "c").attribute(null, "r", ('A' + col).toString() + (index + 1)).attribute(null, "t", "inlineStr")
                    xml.startTag(null, "is").startTag(null, "t").text(value.filter { it >= ' ' || it in "\t\n\r" }.take(32767))
                        .endTag(null, "t").endTag(null, "is").endTag(null, "c")
                }
                xml.endTag(null, "row")
            }
            xml.endTag(null, "sheetData").endTag(null, "worksheet"); xml.endDocument(); xml.flush(); zip.closeEntry()
        }
        return bytes.toByteArray()
    }

    @ReactMethod fun export(period: String, promise: Promise) {
        if (Build.VERSION.SDK_INT < 29) { promise.reject("STORAGE", "Saving this workbook to Downloads requires Android 10 or newer."); return }
        try {
            require(period in setOf("today","tomorrow","week"))
            val rows = meetings(period)
            val bytes = workbook(rows)
            val resolver = ctx.contentResolver
            val filename = "Arman schedule " + period + " " + System.currentTimeMillis() + ".xlsx"
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IllegalStateException("Could not create the workbook in Downloads.")
            try {
                checkNotNull(resolver.openOutputStream(uri)).use { it.write(bytes) }
                val saved = checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() }
                check(MessageDigest.isEqual(bytes,saved)) { "The saved workbook could not be verified." }
                check(resolver.update(uri,ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING,0) },null,null)==1)
            } catch (e: Exception) { resolver.delete(uri,null,null); throw e }
            val publishedName = resolver.query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME,
                MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.IS_PENDING), null, null, null)?.use {
                check(it.moveToFirst() && it.getLong(1) == bytes.size.toLong() && it.getInt(2) == 0)
                it.getString(0)
            } ?: throw IllegalStateException("Published workbook could not be checked.")
            val opened = try {
                val activity = ctx.currentActivity
                activity?.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri,mime)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setPackage("com.microsoft.office.excel"))
                activity != null
            } catch (_: android.content.ActivityNotFoundException) { false } catch (_: SecurityException) { false }
            promise.resolve(Arguments.createMap().apply {
                putString("name", publishedName)
                putString("receipt", uri.toString())
                putString("range", period)
                putInt("entries", rows.size - 1)
                putInt("bytes", bytes.size)
                putBoolean("viewerRequested", opened)
            })
        } catch (e: Exception) { promise.reject("WORKBOOK", e.message ?: "Could not export the schedule.",e) }
    }
}
