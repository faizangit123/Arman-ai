"""Classify the result of a visible Android check, never infer audio or ASR."""


def offline_status(labels, channel, tag):
    voices = {
        f'Android lists an offline voice for {tag}.': 'installed',
        'An offline voice is available in another regional variety of this language.': 'regional',
        'No matching offline voice listed. Install a voice in Android text-to-speech settings.': 'missing',
        'Speech is in use. Check again after playback.': 'busy',
        'Android could not verify the installed voices.': 'unknown',
    }
    if channel == 'output':
        found = [voices[label] for label in labels if label in voices]
    elif channel == 'recognition':
        prefixes = (f'Android offers {tag} for offline recognition.', f'Android queued the {tag} download.',
                    'Download requested.', 'Android reported a download.', 'Android could not complete the request.',
                    f'Android could not verify offline recognition for {tag}.',
                    'Android is still handling another language request.',
                    'Use Android speech settings to manage offline languages')
        found = [label for label in labels if label == f'Android lists {tag} for offline recognition.'
                 or label.startswith(prefixes)]
    else:
        raise ValueError('Missing speech channel')
    if len(found) > 1:
        raise ValueError('Ambiguous speech inventory')
    return found[0] if found else None
