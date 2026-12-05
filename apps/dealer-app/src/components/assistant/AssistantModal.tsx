import React, { useState, useEffect, useRef } from "react";
import { 
  Modal, 
  View, 
  Text, 
  TextInput, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform,
  FlatList,
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiClient as api } from "../../lib/apiClient";
import {
  AI_CONSENT_STORAGE_KEY,
  acceptAiConsent,
  hasAiConsent,
} from "../../lib/aiConsent";

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../constants/theme";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { Tappable } from "../ui/Tappable";
export { AI_CONSENT_STORAGE_KEY };

interface Message {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp?: string;
}

interface AssistantModalProps {
  visible: boolean;
  onClose: () => void;
}

// label is what the chip shows; text is the exact question sent to the assistant.
const SUGGESTIONS = [
  { label: "Card show log", text: "How many cards did I buy in Chicago CardShow?" },
  { label: "Inventory summary", text: "What is my inventory summary & total valuation?" },
  { label: "Monthly profit", text: "How much net profit did I earn this month?" },
  { label: "Aging stock (60+ days)", text: "Show me my aging inventory sitting over 60 days" },
  { label: "Card comps", text: "Check market comps for 2018 Prizm Luka PSA 10" },
  { label: "Top channels", text: "Which sales channel has the highest revenue?" },
];

const TypingIndicator = () => {
  const [statusText, setStatusText] = useState("Thinking…");

  useEffect(() => {
    const timer = setTimeout(() => {
      setStatusText("Checking your data and market comps…");
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.typingRow} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={COLORS.textSecondary} style={{ marginRight: 10 }} />
      <Text style={styles.typingText}>{statusText}</Text>
    </View>
  );
};

export const AssistantModal: React.FC<AssistantModalProps> = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "0",
      role: "model",
      text: "Hi, I'm your RSL Assistant. I can look up your inventory, transactions, daily logs, sales numbers and live market comps.\n\nWhat would you like to know?",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const [hasConsented, setHasConsented] = useState<boolean | null>(null);
  const [showPrivacyNotice, setShowPrivacyNotice] = useState(false);

  useEffect(() => {
    if (visible) {
      hasAiConsent().then(setHasConsented);
    }
  }, [visible]);

  const handleAgreeConsent = async () => {
    try {
      await acceptAiConsent();
      setHasConsented(true);
      setShowPrivacyNotice(false);
    } catch {
      setHasConsented(true);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: Date.now().toString(),
        role: "model",
        text: "Chat cleared. Ask me anything about your inventory, transactions or card comps.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ]);
  };

  const handleSend = async (textToSubmit: string = inputText) => {
    if (!textToSubmit.trim() || isLoading) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMessage: Message = { id: Date.now().toString(), role: "user", text: textToSubmit.trim(), timestamp: timeStr };
    setMessages((prev) => [...prev, userMessage]);
    setInputText("");
    setIsLoading(true);

    try {
      const history = messages
        .filter(m => m.id !== "0")
        .slice(-8)
        .map(m => ({
          role: m.role,
          parts: [{ text: m.text }]
        }));

      const res = await api.post("/v1/assistant/chat", {
        message: textToSubmit.trim(),
        history
      });

      const aiResponseText = res.data?.data?.response || res.data?.response || "I didn't quite catch that.";
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "model",
          text: aiResponseText,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]);
    } catch (e: any) {
      console.error("Assistant Error:", e.response?.data || e.message);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "model",
          text: "I couldn't reach your data just now. Check your connection and try again in a moment.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to format bold `**text**` into styled text spans inside React Native
  const renderFormattedText = (text: string, isUser: boolean) => {
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      const isBullet = line.trim().startsWith("- ") || line.trim().startsWith("* ") || /^\d+\.\s/.test(line.trim());

      return (
        <View key={idx} style={[styles.lineWrapper, isBullet && styles.bulletLine]}>
          <Text style={isUser ? styles.userText : styles.modelText}>
            {parts.map((part, pIdx) => {
              if (part.startsWith("**") && part.endsWith("**")) {
                return (
                  <Text key={pIdx} style={{ fontWeight: "700", color: isUser ? COLORS.white : COLORS.text }}>
                    {part.slice(2, -2)}
                  </Text>
                );
              }
              return part;
            })}
          </Text>
        </View>
      );
    });
  };

  const renderItem = ({ item }: { item: Message }) => {
    const isUser = item.role === "user";
    return (
      <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.modelBubble]}>
        {renderFormattedText(item.text, isUser)}
        {item.timestamp ? (
          <Text style={[styles.timestampText, isUser && styles.userTimestamp]}>
            {item.timestamp}
          </Text>
        ) : null}
      </View>
    );
  };

  const canSend = !!inputText.trim() && !isLoading;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView 
          style={styles.container} 
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.avatar}>
                <Ionicons name="sparkles" size={ICON_SIZE.md} color={COLORS.white} />
              </View>
              <View>
                <Text style={styles.headerTitle} accessibilityRole="header">RSL Assistant</Text>
                <Text style={styles.headerSubtitle}>Answers from your own data</Text>
              </View>
            </View>
            
            <View style={styles.headerRight}>
              {hasConsented && (
                <IconButton
                  icon="shield-checkmark-outline"
                  label="AI privacy info"
                  onPress={() => setShowPrivacyNotice(true)}
                  color={COLORS.textSecondary}
                  size={ICON_SIZE.md}
                />
              )}
              <IconButton
                icon="trash-outline"
                label="Clear chat"
                onPress={handleClearChat}
                color={COLORS.textSecondary}
                size={ICON_SIZE.md}
              />
              <IconButton icon="close" label="Close" onPress={onClose} />
            </View>
          </View>

          {hasConsented === null ? (
            <View style={styles.loadingConsent}>
              <ActivityIndicator size="small" color={COLORS.textSecondary} />
            </View>
          ) : !hasConsented || showPrivacyNotice ? (
            <View style={[styles.consentContainer, { paddingBottom: 16 + insets.bottom }]}>
              <View style={styles.consentHeader}>
                <View style={styles.consentIconBadge}>
                  <Ionicons name="sparkles" size={ICON_SIZE.lg} color={COLORS.primaryText} />
                </View>
                <Text style={styles.consentTitle}>AI-powered assistant</Text>
                <Text style={styles.consentSubtitle}>How your questions are handled</Text>
              </View>

              <ScrollView style={styles.consentScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.disclosureCard}>
                  <View style={styles.disclosureRow}>
                    <View style={styles.rowIconCircle}>
                      <Ionicons name="document-text-outline" size={ICON_SIZE.sm} color={COLORS.textSecondary} />
                    </View>
                    <View style={styles.rowTextWrap}>
                      <Text style={styles.rowHeading}>What is sent</Text>
                      <Text style={styles.rowBody}>
                        When you ask questions or look up cards, your text queries and inventory search terms are sent to generate answers, market comps, and sales insights.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.disclosureDivider} />

                  <View style={styles.disclosureRow}>
                    <View style={styles.rowIconCircle}>
                      <Ionicons name="cloud-outline" size={ICON_SIZE.sm} color={COLORS.textSecondary} />
                    </View>
                    <View style={styles.rowTextWrap}>
                      <Text style={styles.rowHeading}>Who processes it</Text>
                      <Text style={styles.rowBody}>
                        Queries are processed by <Text style={styles.rowBodyStrong}>Google Gemini AI (Google)</Text> using secure AI infrastructure.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.disclosureDivider} />

                  <View style={styles.disclosureRow}>
                    <View style={styles.rowIconCircle}>
                      <Ionicons name="shield-checkmark-outline" size={ICON_SIZE.sm} color={COLORS.success} />
                    </View>
                    <View style={styles.rowTextWrap}>
                      <Text style={styles.rowHeading}>How it's protected</Text>
                      <Text style={styles.rowBody}>
                        Data is encrypted in transit and at rest. Under Google AI data privacy terms, <Text style={styles.rowBodyStrong}>your queries and personal data are never used to train public AI models</Text>.
                      </Text>
                    </View>
                  </View>
                </View>

                <Tappable
                  style={styles.policyLink}
                  onPress={() => Linking.openURL("https://rslcards.com/privacy-policy")}
                  accessibilityRole="link"
                >
                  <Text style={styles.policyLinkText}>Read the RSL Cards Privacy Policy</Text>
                  <Ionicons name="open-outline" size={ICON_SIZE.sm} color={COLORS.primaryText} />
                </Tappable>
              </ScrollView>

              <View style={styles.consentActions}>
                {!hasConsented ? (
                  <>
                    <Button label="Decline" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
                    <Button label="Agree & Continue" variant="primary" onPress={handleAgreeConsent} style={{ flex: 2 }} />
                  </>
                ) : (
                  <Button label="Close" variant="secondary" onPress={() => setShowPrivacyNotice(false)} style={{ flex: 1 }} />
                )}
              </View>
            </View>
          ) : (
            <>
              {/* Chat List */}
              <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderItem}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.chatList}
                keyboardShouldPersistTaps="handled"
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                ListHeaderComponent={(
                  messages.length <= 2 ? (
                    <View style={styles.suggestionsContainer}>
                      <Text style={styles.suggestionsHeader}>Try asking</Text>
                      <View style={styles.suggestionsList}>
                        {SUGGESTIONS.map((sug, i) => (
                          <Tappable
                            key={i}
                            style={styles.suggestionRow}
                            onPress={() => handleSend(sug.text)}
                            accessibilityLabel={`Ask: ${sug.text}`}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={styles.suggestionLabel}>{sug.label}</Text>
                              <Text style={styles.suggestionText} numberOfLines={1}>{sug.text}</Text>
                            </View>
                            <Ionicons name="arrow-up-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} style={{ transform: [{ rotate: "45deg" }] }} />
                          </Tappable>
                        ))}
                      </View>
                    </View>
                  ) : null
                )}
                ListFooterComponent={isLoading ? (
                  <View style={[styles.messageBubble, styles.modelBubble]}>
                    <TypingIndicator />
                  </View>
                ) : null}
              />

              {/* Input Area */}
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Ask about stock, profit or comps"
                  placeholderTextColor={COLORS.textMuted}
                  selectionColor={COLORS.primaryText}
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmitEditing={() => handleSend()}
                  returnKeyType="send"
                  accessibilityLabel="Message"
                />
                
                <IconButton
                  icon="arrow-up"
                  label="Send message"
                  onPress={() => handleSend()}
                  disabled={!canSend}
                  color={COLORS.white}
                  size={ICON_SIZE.md}
                  style={styles.sendBtn}
                />
              </View>

              {/* AI Privacy Disclaimer footer */}
              <View style={[styles.privacyDisclaimerRow, { paddingBottom: 8 + insets.bottom }]}>
                <Ionicons name="shield-checkmark-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
                <Text style={styles.privacyDisclaimerText}>
                  Powered by Google Gemini. Your data is never used for model training.
                </Text>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: COLORS.background,
    height: "85%",
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexShrink: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    ...TYPE.headline,
    color: COLORS.text,
  },
  headerSubtitle: {
    ...TYPE.caption,
    color: COLORS.textMuted,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  chatList: {
    padding: 16,
    flexGrow: 1,
  },
  messageBubble: {
    maxWidth: "85%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    marginBottom: 12,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: RADIUS.xs,
  },
  modelBubble: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lineWrapper: {
    marginVertical: 2,
  },
  bulletLine: {
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.border,
  },
  userText: {
    ...TYPE.callout,
    lineHeight: 21,
    color: COLORS.white,
  },
  modelText: {
    ...TYPE.callout,
    lineHeight: 21,
    color: COLORS.text,
  },
  timestampText: {
    ...TYPE.caption,
    fontWeight: "400",
    color: COLORS.textMuted,
    marginTop: 4,
  },
  userTimestamp: {
    textAlign: "right",
    color: "rgba(255,255,255,0.75)",
  },
  typingRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  typingText: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  suggestionsContainer: {
    marginBottom: 16,
  },
  suggestionsHeader: {
    ...TYPE.overline,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  suggestionsList: {
    gap: 8,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  suggestionLabel: {
    ...TYPE.footnote,
    fontWeight: "600",
    color: COLORS.text,
  },
  suggestionText: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  inputRow: {
    flexDirection: "row",
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    alignItems: "center",
  },
  input: {
    flex: 1,
    height: 44,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 0,
    fontSize: 16,
  },
  sendBtn: {
    backgroundColor: COLORS.primary,
  },
  loadingConsent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  consentContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    justifyContent: "space-between",
  },
  consentHeader: {
    alignItems: "center",
    marginBottom: 16,
  },
  consentIconBadge: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  consentTitle: {
    ...TYPE.title3,
    color: COLORS.text,
    textAlign: "center",
  },
  consentSubtitle: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: "center",
  },
  consentScroll: {
    flex: 1,
  },
  disclosureCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 8,
  },
  disclosureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  rowIconCircle: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceRaised,
    justifyContent: "center",
    alignItems: "center",
  },
  rowTextWrap: {
    flex: 1,
  },
  rowHeading: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 4,
  },
  rowBody: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
  },
  rowBodyStrong: {
    color: COLORS.text,
    fontWeight: "600",
  },
  disclosureDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: 14,
  },
  policyLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    marginBottom: 8,
  },
  policyLinkText: {
    ...TYPE.footnote,
    fontWeight: "600",
    color: COLORS.primaryText,
  },
  consentActions: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 12,
  },
  privacyDisclaimerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 4,
    paddingHorizontal: 16,
  },
  privacyDisclaimerText: {
    ...TYPE.caption,
    fontWeight: "400",
    color: COLORS.textMuted,
    flexShrink: 1,
    textAlign: "center",
  },
});
