package ai.arman.personal

internal object MailPreview {
    const val supported = false
    const val enabled = false
    fun summaries(): List<String>? = null
    fun selectable():List<String> = emptyList()
    fun diagnostic()=""
    fun whatsAppPreviews():String = error("Share selected WhatsApp text with Arman in this edition.")
    fun previewRows(priorityOnly:Boolean):String = error("Notification previews unavailable")
    fun messages(priorityOnly:Boolean=true):String = error("Share selected message text with Arman in this edition.")
    fun replyTarget():String = error("Notification replies require the full edition and an active WhatsApp alert.")
    fun automatic(action:String,name:String,body:String):String=error("Automatic replies require the full edition.")
    fun reply(id:String,name:String,body:String,consume:()->Boolean):Unit = error("Notification replies require the full edition.")
}
