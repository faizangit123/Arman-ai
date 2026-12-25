"""Execute the app's own language parser and Kotlin writer on synthetic local data."""
from pathlib import Path
import os
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile


def exercise():
    mobile=Path(__file__).resolve().parents[1]
    lib=next(Path(os.environ["GRADLE_USER_HOME"]).glob("wrapper/dists/gradle-8.14.3-*/*/gradle-8.14.3/lib"))
    java=Path(os.environ["JAVA_HOME"])/"bin"/"java.exe"
    stdlib=next(lib.glob("kotlin-stdlib-2*.jar"))
    workspace=Path(tempfile.mkdtemp(prefix="arman-office-roundtrip-"))
    if workspace.drive.upper()!="D:":
        raise RuntimeError("Use the project D environment")
    draft=subprocess.check_output(["node","--experimental-strip-types","--input-type=module","-e", """
      import {newFile,editDraft,normalizeTurn} from './companionLogic.ts';
      const original=newFile('Create an Excel workbook named Supplies with rows Item,Amount; Pens & paper,950; Labels,75');
      const fixed=editDraft(original,normalizeTurn('B 2 ko 1250 kar do'));
      if(!fixed||fixed.body===original.body||!original.body.includes('950'))throw Error('Correction failed');
      process.stdout.write(fixed.body);
    """],cwd=mobile)
    (workspace/"body.txt").write_bytes(draft)
    # Only the locally validated draft crosses into the disposable writer.
    revision=subprocess.check_output(["node","--experimental-strip-types","--input-type=module","-e", '''
      import {semanticReads} from './researchGroup.ts';
      const plan=semanticReads('What is mica and in word Report append समीक्षा & actions then open the saved copy');
      const graph=plan.select(JSON.stringify({goals:[
        {source:'public',end:3,after:0},{source:'documentReview',end:11,after:0},{source:'viewer',end:16,after:2}]}));
      if(!graph?.document?.viewer||graph.document.draft.source!=='Report.docx')throw Error('Unverified document request');
      process.stdout.write(graph.document.draft.body);
    '''],cwd=mobile)
    (workspace/"revision.txt").write_bytes(revision)
    entry=workspace/"RoundTrip.kt"
    entry.write_text('''package ai.arman.personal
import java.io.File
fun main(){
    val value=OfficeArchive.create(File("body.txt").readText(),true)
    File("Supplies.xlsx").writeBytes(value)
    val cells="0.123456789012345678\\t=1+2\\t_x0041_\\t00056\\tहिंदी 😀"
    File("Exact.xlsx").writeBytes(OfficeArchive.create(cells,true))
    File("Report.docx").writeBytes(OfficeArchive.create("पहला 😀\\nA & B",false))
    val original=File("Report.docx")
    val revised=original.inputStream().use { OfficeArchive.revise(original.name,File("revision.txt").readText(),it) }
    File("Updated.docx").writeBytes(revised)
    val sheet=File("Supplies.xlsx")
    val changed=sheet.inputStream().use { OfficeArchive.revise(sheet.name,"B3\\n=12+19",it) }
    File("Updated.xlsx").writeBytes(changed)
    check(runCatching { sheet.inputStream().use { OfficeArchive.revise(sheet.name,"Q90\\nbad",it) } }.isFailure)
    check(runCatching { OfficeArchive.create("a".repeat(32768),true) }.isFailure)
    check(runCatching { OfficeArchive.create(0xD800.toChar().toString(),false) }.isFailure)
}
''',encoding='utf-8')
    writer=mobile/"android/app/src/main/java/ai/arman/personal/OfficeArchive.kt"
    cmd=[java,"-Xmx320m","-Djava.io.tmpdir="+str(workspace)]
    subprocess.run(cmd+["-cp",str(lib/"*"),"org.jetbrains.kotlin.cli.jvm.K2JVMCompiler",
        "-no-stdlib","-no-reflect","-classpath",str(stdlib),str(writer),str(entry),"-d","office.jar"],
        cwd=workspace,check=True,timeout=180)
    subprocess.run(cmd+["-cp","office.jar"+os.pathsep+str(stdlib),"ai.arman.personal.RoundTripKt"],
        cwd=workspace,check=True,timeout=40)
    with zipfile.ZipFile(workspace/"Exact.xlsx") as package:
        sheet=ET.fromstring(package.read("xl/worksheets/sheet1.xml"))
        cells=sheet.findall(".//{*}c")
        assert all(cell.get("t")=="inlineStr" for cell in cells)
        assert ["".join(c.itertext()) for c in cells]==["0.123456789012345678","=1+2","_x005F_x0041_","00056","हिंदी 😀"]
        assert not sheet.findall(".//{*}f")
    with zipfile.ZipFile(workspace/"Report.docx") as package:
        document=ET.fromstring(package.read("word/document.xml"))
        assert [t.text for t in document.findall(".//{*}t")]==["पहला 😀","A & B"]
    with zipfile.ZipFile(workspace/"Updated.docx") as package:
        document=ET.fromstring(package.read("word/document.xml"))
        assert [t.text for t in document.findall(".//{*}t")]==["पहला 😀","A & B","समीक्षा & actions"]
    with zipfile.ZipFile(workspace/"Updated.xlsx") as package:
        sheet=ET.fromstring(package.read("xl/worksheets/sheet1.xml"))
        cell=sheet.find(".//{*}c[@r='B3']")
        assert cell.get("t")=="inlineStr" and "".join(cell.itertext())=="=12+19" and not sheet.findall(".//{*}f")
    print("Reopened both revisions. Verified Unicode paragraph, literal cell, unknown cell refusal and untouched originals.")
    with zipfile.ZipFile(workspace/"Supplies.xlsx") as package:
        assert package.testzip() is None
        for member in package.namelist():
            ET.fromstring(package.read(member))
        sheet=ET.fromstring(package.read("xl/worksheets/sheet1.xml"))
        values={cell.get("r"):"".join(cell.itertext()) for cell in sheet.findall(".//{*}c")}
        assert values=={"A1":"Item","B1":"Amount","A2":"Pens & paper","B2":"1250","A3":"Labels","B3":"75"}
        assert not sheet.findall(".//{*}f")
        print("Reopened",workspace/"Supplies.xlsx","B2 corrected from 950 to 1250. All six values verified.")


if __name__=="__main__":
    exercise()
