package ai.arman.personal

/** Host-only fake provider. This file has no Android or network dependencies. */
fun main() {
    var time = 1_000_000L
    val clock = { time }
    val gate = OneReply(clock, clock)
    val who = OneReply.Target("com.whatsapp", "profile|direct", "Fixture")
    val reviewed = OneReply.Review(who, "I will respond later", "original")
    var writable = true
    var safe = true
    var lost = false
    var attempts = 0
    var status: OneReply.Outcome? = null
    fun arm() {
        gate.review(reviewed)
        gate.enable { it == reviewed }
        time++
    }
    fun message() = OneReply.Incoming(who,time,time,true,"On the way",false)
    fun submit(event: OneReply.Incoming, checkNow: () -> Boolean = { safe }) =
        gate.receive(event, { checkNow() }, {
            if (writable) status = it
            writable
        }, { rule ->
            check(status == OneReply.Outcome.UNKNOWN)
            check(rule == reviewed)
            check(!gate.isArmed())
            attempts++
            if (lost) error("simulated lost acknowledgement")
        })

    gate.review(reviewed)
    time += 60_000
    check(runCatching { gate.enable { true } }.isFailure)
    gate.review(reviewed)
    check(runCatching { gate.enable { false } }.isFailure)
    check(runCatching { gate.enable { true } }.isFailure)
    arm()
    check("Fixture" !in gate.status(null,true))
    check("Fixture" in gate.status(null,false))
    val original = message()
    for (other in listOf(who.copy(app="another"),who.copy(thread="other"),who.copy(thread="work|direct"))) {
        check(submit(original.copy(target=other)) == null && gate.isArmed())
    }
    check(submit(original.copy(sent=time-1)) == null)
    check(submit(original.copy(posted=time-1)) == null)
    gate.cancel()
    check(submit(original) == null)
    arm()
    time += 899_999
    check(submit(message()) == null)
    check(gate.status(null,false) == OneReply.Outcome.EXPIRED.detail)

    for (unsafe in listOf<(OneReply.Incoming)->OneReply.Incoming>(
        {it.copy(target=who.copy(name="Different"))}, {it.copy(direct=false)},
        {it.copy(priority=true)}, {it.copy(text="Need help now")}, {it.copy(text="OTP 123456")},
        {it.copy(text="Please transfer money")}, {it.copy(text="तुरंत मदद")}, {it.copy(text="Where are you?")},
        {it.copy(text="")}, {it.copy(sent=time+600_100)}
    )) {
        arm()
        check(submit(unsafe(message())) == OneReply.Outcome.REVIEW)
        check(!gate.isArmed())
    }
    arm()
    safe = false
    check(submit(message()) == OneReply.Outcome.REVIEW)
    safe = true
    arm()
    var checks=0
    check(submit(message()) { ++checks == 1 } == OneReply.Outcome.REVIEW)
    arm()
    writable = false
    check(submit(message()) == OneReply.Outcome.REVIEW)
    writable = true
    check(attempts == 0)
    arm()
    check(submit(message()) == OneReply.Outcome.SUBMITTED)
    check(submit(message()) == null && attempts == 1)
    check(OneReply(clock,clock).status(status,true).contains("Delivery is unconfirmed"))
    arm()
    lost=true
    check(submit(message()) == OneReply.Outcome.UNKNOWN)
    val restart=OneReply(clock,clock)
    check(!restart.isArmed() && restart.status(status,false).contains("won't retry"))
    check(submit(message()) == null && attempts == 2)
    println("One-reply fake passed binding, cancellation, deadlines, duplicate, privacy, review, restart and uncertain submission checks.")
}
