import io
import struct
import unittest
from verification.local_candidate import metadata, WEIGHTS, matches_header, HEADERS


def header(template='fixture', file_type=15):
    def field(text):
        raw=text.encode()
        return struct.pack('<Q',len(raw))+raw

    fields = {
        'general.architecture':struct.pack('<I',8)+field('test'),
        'general.file_type':struct.pack('<II',4,file_type),
        'tokenizer.ggml.model':struct.pack('<I',8)+field('bpe'),
        'tokenizer.ggml.tokens':struct.pack('<IIQ',9,8,2)+field('test')+field('x'),
        'tokenizer.chat_template':struct.pack('<I',8)+field(template),
    }
    return io.BytesIO(b'GGUF'+struct.pack('<IQQ',3,12,len(fields))+
                      b''.join(field(k)+v for k,v in fields.items()))


class HeaderTest(unittest.TestCase):
    def test_candidate_header_records_identity_without_copying_the_vocabulary(self):
        result=metadata(header())
        self.assertEqual((result['vocab'],result['tensors'],result['quant']),(2,12,'Q4_K_M'))
        self.assertEqual(metadata(header(file_type=7))['quant'],'Q8_0')
        self.assertNotIn('fixture',str(result))
        self.assertEqual(len(set(v[3] for v in WEIGHTS.values())),len(WEIGHTS))
        self.assertTrue(all(len(v[3])==64 and int(v[3],16) for v in WEIGHTS.values()))

    def test_rejects_mismatched_or_incomplete_artifacts(self):
        for source in (header(''),header(file_type=0),io.BytesIO(b'nope'),io.BytesIO(b'GGUF')):
            with self.assertRaises((ValueError,struct.error)):
                metadata(source)

    def test_mismatched_template_or_tokenizer_cannot_count_as_the_pinned_model(self):
        for tag,(vocab,tensors,template) in HEADERS.items():
            info=dict(architecture=WEIGHTS[tag][1], quant='Q8_0' if tag=='light' else 'Q4_K_M', tokenizer='gpt2',
                      vocab=vocab,tensors=tensors,template_sha256=template)
            self.assertTrue(matches_header(tag,info))
            for key,value in [('vocab',1),('template_sha256','0'*64),('quant','Q2'),('tokenizer','other')]:
                self.assertFalse(matches_header(tag,{**info,key:value}))
            self.assertFalse(matches_header('unknown',info))
