package ai.arman.personal;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

// The version fixes the KDF and cipher. Never take cost parameters from an import.
final class NotesEnvelope {
    private static final byte[] MAGIC = "ARMAN-NOTES-1".getBytes(StandardCharsets.US_ASCII);
    private static final int HEADER = MAGIC.length + 16 + 12;
    static final int LIMIT = 4 * 1024 * 1024;
    private static Cipher cipher(int mode, String password, byte[] header) throws GeneralSecurityException {
        if (password.length() < 12 || password.length() > 128) throw new GeneralSecurityException();
        byte[] salt = Arrays.copyOfRange(header, MAGIC.length, MAGIC.length + 16);
        char[] chars = password.toCharArray();
        PBEKeySpec spec = new PBEKeySpec(chars, salt, 600000, 256);
        Arrays.fill(chars, '\0');
        try {
            byte[] key = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            try {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, header, HEADER - 12, 12));
                cipher.updateAAD(header);
                return cipher;
            } finally { Arrays.fill(key, (byte) 0); }
        } finally { spec.clearPassword(); }
    }
    static byte[] seal(String password, String text) throws GeneralSecurityException {
        byte[] body = text.getBytes(StandardCharsets.UTF_8);
        try {
            if (body.length + HEADER + 16 > LIMIT) throw new GeneralSecurityException();
            byte[] header = new byte[HEADER];
            new SecureRandom().nextBytes(header);
            System.arraycopy(MAGIC, 0, header, 0, MAGIC.length);
            byte[] sealed = cipher(Cipher.ENCRYPT_MODE, password, header).doFinal(body);
            return ByteBuffer.allocate(HEADER + sealed.length).put(header).put(sealed).array();
        } finally { Arrays.fill(body, (byte) 0); }
    }
    static String open(String password, byte[] file) throws GeneralSecurityException {
        if (file.length < HEADER + 16 || file.length > LIMIT ||
                !Arrays.equals(MAGIC, Arrays.copyOf(file, MAGIC.length))) throw new GeneralSecurityException();
        byte[] clear = cipher(Cipher.DECRYPT_MODE, password, Arrays.copyOf(file, HEADER))
                .doFinal(file, HEADER, file.length - HEADER);
        try { return new String(clear, StandardCharsets.UTF_8); }
        finally { Arrays.fill(clear, (byte) 0); }
    }
}
