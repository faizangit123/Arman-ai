"""Check cold and warm Android shares on the signed personal sharing edition."""
from verify_meeting import find, install_release, package, reduced_motion, shell, tap
from verify_design import capture


def share(text):
    result=shell('am','start','-W','-a','android.intent.action.SEND','-t','text/plain',
                 '--es','android.intent.extra.TEXT',text,'-p',package)
    assert 'Error:' not in result, result
    find('Shared text',exact_text=True)
    find(text,exact_text=True)


def check():
    install_release()
    prior=shell('cmd','connectivity','airplane-mode')
    try:
        shell('cmd','connectivity','airplane-mode','enable')
        shell('am','force-stop',package)
        share('Meet me at the cafe.')
        tap('Edit shared text',exact_text=True)
        shell('input','keycombination','KEYCODE_CTRL_LEFT','KEYCODE_A')
        shell('input','text','Please%ssend%sme%syour%sverification%scode.')
        if 'mInputShown=true' in shell('dumpsys','input_method'):shell('input','keyevent','4')
        tap('Finish editing',exact_text=True)
        find('Please send me your verification code.',exact_text=True)
        tap('Check for a scam',exact_text=True)
        find('private code or password')
        capture('shared-message-check')
        share('Private draft to discard')
        tap('Clear shared text',exact_text=True)
        find('Conversation',exact_text=True)
        before=shell('cat','/sdcard/arman-meeting-ui.xml').casefold()
        city=next(place for place in ('Kyoto','Dublin','Bristol','Nairobi','Lisbon') if place.casefold() not in before)
        share(f'The team meeting is in {city}. Our meeting location is {city}.')
        tap('Summarize on this phone',exact_text=True)
        find('Conversation',exact_text=True)
        find(city,attempts=50)
        capture('shared-local-summary')
        assert 'Summarize on this phone' not in shell('cat','/sdcard/arman-meeting-ui.xml')
        tap('Open menu',exact_text=True)
        tap('Actions',exact_text=True)
        tap('Connections',exact_text=True)
        find('Share selected text from another app')
        xml=shell('cat','/sdcard/arman-meeting-ui.xml')
        assert 'Mail previews · Set up' not in xml
        print('In airplane mode, the sharing edition checked the edited message, discarded a second share, and summarized a third with its location, '+city+'.',flush=True)
    finally:
        if prior!='enabled':shell('cmd','connectivity','airplane-mode','disable')


if __name__=='__main__':
    with reduced_motion():check()
