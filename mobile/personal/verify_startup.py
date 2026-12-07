"""Measure three process-cold launches on a disposable emulator with existing app data."""
import json
import re
import statistics
import time

from verify_meeting import find, install_release, package, shell


def measure():
    install_release()
    samples = []
    for _ in range(3):
        shell('am', 'force-stop', package)
        activity = shell('am', 'start', '-W', '-n', package + '/.MainActivity')
        assert 'LaunchState: COLD' in activity, activity
        time.sleep(5)
        frames = shell('dumpsys', 'gfxinfo', package)
        samples.append({
            'activity_ms': int(re.search(r'TotalTime:\s*(\d+)', activity)[1]),
            'frames': int(re.search(r'Total frames rendered:\s*(\d+)', frames)[1]),
            'janky': int(re.search(r'Janky frames:\s*(\d+)', frames)[1]),
        })
        # Keep hierarchy inspection outside the frame sample.
        find('Speak to Arman', exact_text=True)
        print(json.dumps(samples[-1]), flush=True)
    total = sum(row['frames'] for row in samples)
    assert total > 0
    print('Median cold activity ms:', statistics.median(row['activity_ms'] for row in samples))
    print('Janky / sampled frames:', sum(row['janky'] for row in samples), '/', total)


if __name__ == '__main__':
    measure()
