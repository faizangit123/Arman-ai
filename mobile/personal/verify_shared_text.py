"""Check cold and warm Android shares on the signed personal sharing edition."""
from verify_meeting import find, install_release, package, reduced_motion, shell, tap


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
        share('Please send me your verification code.')
        tap('Check for a scam',exact_text=True)
        find('private code or password')
        share('The team meeting is in Paris. Our meeting location is Paris.')
        tap('Summarize on this phone',exact_text=True)
        find('Paris',attempts=50)
        find('Conversation',exact_text=True)
        assert 'Summarize on this phone' not in shell('cat','/sdcard/arman-meeting-ui.xml')
        tap('Open menu',exact_text=True)
        tap('Connections',exact_text=True)
        find('Share selected text from another app')
        xml=shell('cat','/sdcard/arman-meeting-ui.xml')
        assert 'Mail previews · Set up' not in xml
        print('Sharing edition received cold and warm Android text shares, checked the first for scam signals and summarized the second with Paris in airplane mode.',flush=True)
    finally:
        if prior!='enabled':shell('cmd','connectivity','airplane-mode','disable')


if __name__=='__main__':
    with reduced_motion():check()
