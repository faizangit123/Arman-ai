"""Exercise navigation, schedule detail and connection screens at larger Android text size."""
from verify_design import capture, element, tap
import time
from verification.android_evidence import labels_of
from verify_meeting import install_release, reduced_motion, reset_activity, shell, read_test_screen, package


def menu(label):
    reset_activity()
    tap('Open menu')
    tap('Actions' if label=='Connections' else 'Settings' if label in ('Online help and privacy','Voice and language','Link a desktop') else 'Your day')
    tap(label, scroll=True)


def organizer():
    menu('My day')
    tap('Tomorrow')
    tap('Prepare my briefing', scroll=True)
    element('Prepare selected sources', scroll=True)
    capture('briefing-sources-large-text')
    menu('Notes, reminders and tools')
    tap('Personal memory', scroll=True)
    tap('People')
    element('Search memories')
    menu('Notes, reminders and tools')
    tap('Reminders', scroll=True)
    tap('Add reminder in conversation')
    # Generated clarification and cancellation wording can vary. Look
    # for the actual empty review card and its removal, not a sentence.
    element('Waiting for a time', scroll=True)
    element('Cancel reminder', scroll=True)
    capture('reminder-empty-review-large-text')
    tap('Cancel reminder', scroll=True)
    for _ in range(16):
        tree = read_test_screen()
        if tree is not None:
            labels = labels_of(tree, package)
            if ('Conversation history' in labels and
                    not {'Waiting for a time', 'Set reminder', 'Cancel reminder'}.intersection(labels)):
                break
        time.sleep(.5)
    else:
        raise AssertionError('Reminder review removal was not observed')
    print('Briefing, memory and reminder routes passed at 130% text.', flush=True)


def connections():
    menu('Connections')
    tap('Calendar, contacts and microphone')
    element('Microphone', scroll=True)
    tap('Close phone access')
    tap('Gmail and Outlook')
    element('Scheduled mail and reply checks', scroll=True)
    tap('Refresh mail tasks', scroll=True)
    print('Android permissions and mail queue opened at 130% text.', flush=True)


def settings():
    menu('Online help and privacy')
    element('Answers on this phone', scroll=True)
    element('Allow automatic public research', scroll=True)
    tree = read_test_screen()
    assert tree is not None, 'Privacy screen is unavailable'
    visible = set(labels_of(tree, package))
    assert not visible.intersection({'Temporary access pass', 'Connect private online service',
                                     'Developer diagnostics'}), 'Setup leaked into ordinary settings'
    menu('Voice and language')
    element('Try system speech', scroll=True)
    menu('Link a desktop')
    element('Desktop link')
    capture('desktop-link-large-text')
    print('Voice, online privacy and desktop panels opened at 130% text.', flush=True)


def check(groups=(organizer, connections, settings)):
    install_release()
    previous = shell('settings', 'get', 'system', 'font_scale')
    try:
        shell('settings', 'put', 'system', 'font_scale', '1.3')
        for group in groups:
            group()
    finally:
        if previous == 'null':
            shell('settings','delete','system','font_scale')
        else:
            shell('settings','put','system','font_scale',previous)
        reset_activity()


if __name__=='__main__':
    with reduced_motion():
        check()
