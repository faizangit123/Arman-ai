"""Exercise navigation, schedule detail and connection screens at larger Android text size."""
from verify_design import capture, element, tap
from verify_actions import enter
from verify_meeting import install_release, reduced_motion, reset_activity, shell


def menu(label):
    reset_activity()
    tap('Open menu')
    tap('Actions' if label=='Connections' else 'Settings' if label in ('AI Engine','Voice and language','Link a desktop') else 'Your day')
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
    element('What should I remind you to do?')
    enter('Cancel reminder')
    element('Reminder cancelled.')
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
    menu('AI Engine')
    tap('Connect private online service', scroll=True)
    element('Temporary access pass', scroll=True)
    menu('Voice and language')
    element('Try system speech', scroll=True)
    menu('Link a desktop')
    element('Desktop link')
    capture('desktop-link-large-text')
    print('Voice, AI-service setup and desktop panels opened at 130% text.', flush=True)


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
