"""Local markup controls. No live traffic or received page content."""
import unittest
from unittest.mock import patch
from verification import public_transport


class SectionBinding(unittest.TestCase):
    def parse(self, html):
        with patch.object(public_transport, 'get', side_effect=['', html]):
            return public_transport.read('page', 'https://fixture.example/science')

    def test_heading_scopes_only_the_adjacent_claim(self):
        page = self.parse('<title>Reference</title><h2>New <b>topic</b></h2>'
                          '<div><p>It is a curved lens.</p></div>'
                          '<p>It is a different tool without a section.</p>'
                          '<h3>Another term</h3><p>Skip</p>'
                          '<p>This is not associated with the preceding label.</p>')
        self.assertEqual(page['headings'], ['New topic', '', ''])
        self.assertEqual(len(page['lines']), len(page['headings']))
        self.assertEqual(page['title'], 'Reference')

    def test_term_applies_to_a_single_matching_definition_slot(self):
        page = self.parse('<dl><dt>Torque</dt><dd>A measure of rotational force.</dd>'
                          '<dd>A later description has no attached term.</dd>'
                          '<dt>Light</dt></dl><p>This is unrelated body text in another section.</p>')
        self.assertEqual(page['headings'], ['Torque', '', ''])
        self.assertEqual(page['glosses'], [True, False, False])

    def test_cross_section_text_or_large_gap_expires_the_label(self):
        for boundary in ('</section><section>', '<div>Unrelated</div>', ' '*513):
            page = self.parse('<h2>Earlier</h2>'+boundary+'<p>It is an unrelated sentence in a later block.</p>')
            self.assertEqual(page['headings'], [''])
