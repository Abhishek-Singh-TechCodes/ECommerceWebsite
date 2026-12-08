package store;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class JsonHelper {
    public static String escape(String text) {
        if (text == null) {
            return "";
        }
        return text.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r");
    }

    // Parses simple flat string/number fields from a JSON object body.
    public static Map<String, String> parseFlatObject(String json) {
        Map<String, String> result = new HashMap<>();
        if (json == null) {
            return result;
        }
        String trimmed = json.trim();
        if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
            return result;
        }
        String body = trimmed.substring(1, trimmed.length() - 1);

        int i = 0;
        while (i < body.length()) {
            while (i < body.length() && (Character.isWhitespace(body.charAt(i)) || body.charAt(i) == ',')) {
                i++;
            }
            if (i >= body.length() || body.charAt(i) != '"') {
                break;
            }
            int keyEnd = findClosingQuote(body, i + 1);
            if (keyEnd < 0) break;
            String key = body.substring(i + 1, keyEnd);

            i = keyEnd + 1;
            while (i < body.length() && body.charAt(i) != ':') {
                i++;
            }
            i++; // skip ':'
            while (i < body.length() && Character.isWhitespace(body.charAt(i))) {
                i++;
            }
            if (i >= body.length()) break;

            if (body.charAt(i) == '"') {
                int valEnd = findClosingQuote(body, i + 1);
                if (valEnd < 0) break;
                result.put(key, unescape(body.substring(i + 1, valEnd)));
                i = valEnd + 1;
            } else if (body.charAt(i) == '[') {
                int arrEnd = findMatchingBracket(body, i, '[', ']');
                if (arrEnd < 0) break;
                result.put(key, body.substring(i, arrEnd + 1));
                i = arrEnd + 1;
            } else {
                int valEnd = i;
                while (valEnd < body.length() && body.charAt(valEnd) != ',') {
                    valEnd++;
                }
                result.put(key, body.substring(i, valEnd).trim());
                i = valEnd;
            }
        }
        return result;
    }

    public static List<Map<String, String>> parseObjectArray(String arrayJson) {
        List<Map<String, String>> list = new ArrayList<>();
        if (arrayJson == null) return list;
        String trimmed = arrayJson.trim();
        if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return list;

        int i = 1;
        while (i < trimmed.length() - 1) {
            while (i < trimmed.length() - 1 && trimmed.charAt(i) != '{') {
                i++;
            }
            if (i >= trimmed.length() - 1) break;
            int objEnd = findMatchingBracket(trimmed, i, '{', '}');
            if (objEnd < 0) break;
            list.add(parseFlatObject(trimmed.substring(i, objEnd + 1)));
            i = objEnd + 1;
        }
        return list;
    }

    private static int findClosingQuote(String s, int start) {
        for (int i = start; i < s.length(); i++) {
            if (s.charAt(i) == '"' && s.charAt(i - 1) != '\\') {
                return i;
            }
        }
        return -1;
    }

    private static int findMatchingBracket(String s, int start, char open, char close) {
        int depth = 0;
        boolean inQuotes = false;
        for (int i = start; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '"' && (i == 0 || s.charAt(i - 1) != '\\')) {
                inQuotes = !inQuotes;
            }
            if (inQuotes) continue;
            if (ch == open) depth++;
            if (ch == close) {
                depth--;
                if (depth == 0) return i;
            }
        }
        return -1;
    }

    private static String unescape(String s) {
        return s.replace("\\\"", "\"")
                .replace("\\\\", "\\")
                .replace("\\n", "\n")
                .replace("\\r", "\r");
    }
}
