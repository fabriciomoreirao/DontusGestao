"use client";
import { workspaceFileUrl } from "@/lib/workspace-upload";

import type { ChatMention } from "@/lib/chat-mentions";
import ChatTypingIndicator from "@/app/ChatTypingIndicator";
import ChatRoomMenu from "@/app/ChatRoomMenu";
import { openReminderComposer } from "@/app/ReminderAction";
import useChatTypingPublisher from "@/app/useChatTypingPublisher";
import useVoiceRecorder from "@/app/useVoiceRecorder";
import CheckboxMultiSelect from "@/app/CheckboxMultiSelect";
import MessageText from "@/app/MessageText";
import InternalChatDraftComposer from "@/app/InternalChatDraftComposer";
import ChatMediaViewer from "@/app/ChatMediaViewer";

import { chatDayKey, chatDayLabel } from "@/lib/chat-days";
import { continuesChatGroup } from "@/lib/chat-groups";
import { chatUnreadTotals } from "@/lib/internal-chat-state";
import { isCloseToChatEnd, syncChatEnd } from "@/lib/chat-scroll";
import { messagePreview, parsePoll } from "@/lib/chat-message-preview";

import {
  Bell,
  BellOff,
  BellRing,
  Bookmark,
  Maximize2,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Camera,
  Check,
  CheckCheck,
  Download,
  FileText,
  LockKeyhole,
  Gift,
  LogOut,
  Mic,
  Square,
  Ellipsis,
  Settings,
  Paperclip,
  Pencil,
  Trash2,
  Pin,
  PinOff,
  Plus,
  Reply,
  Search,
  SquarePen,
  Send,
  SmilePlus,
  UsersRound,
  X,
} from "lucide-react";
import {
  Fragment,
  FormEvent,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
} from "react";
import ChatAppearanceModal from "@/app/ChatAppearanceModal";
import {
  chatAppearanceKey,
  chatAppearanceStyle,
  parseChatAppearance,
} from "@/lib/chat-appearance";
import { userIsOnline } from "@/lib/chat-presence";
import useActivityClock from "@/app/useActivityClock";
import { chatReplyPreview, type ChatReplyMessage } from "@/lib/chat-replies";
import { chatMessageWindow } from "@/lib/chat-navigation";
import {
  CHAT_REACTIONS,
  chatSeenLabel,
  chatListDateLabel,
} from "@/lib/chat-receipts";
import { clipboardImages } from "@/lib/clipboard-images";
import { createChatDraftStore } from "@/lib/chat-drafts";

export type InternalChatUser = {
  id: string;
  name: string;
  email: string;
  departmentName: string;
  photoDataUrl: string;
  jobTitle: string;
  isCoordinator: boolean;
  isOnline?: boolean;
  lastSeenAt?: string | null;
};

export type InternalChatMessage = {
  pending?: boolean;
  id: string;
  roomId: string;
  senderUserId: string;
  senderName: string;
  senderPhotoDataUrl: string;
  senderIsCoordinator: boolean;
  type: "text" | "sticker" | "image" | "video" | "audio" | "file" | "poll";
  body: string;
  fileName: string;
  contentType: string;
  hasAttachment: boolean;
  isPinned: boolean;
  createdAt: string;
  mentions?: ChatMention[];
  isUnread?: boolean;
  replyTo?: ChatReplyMessage | null;
  seenAt?: string | null;
  seenByCount?: number;
  recipientCount?: number;
  reactions?: Array<{
    emoji: string;
    count: number;
    userIds: string[];
    userNames: string[];
  }>;
  receiptState?: "sent" | "delivered" | "seen";
  editedAt?: string | null;
  deletedAt?: string | null;
  version?: number;
};

export type InternalChatRoom = {
  messagesPartial?: boolean;
  id: string;
  name: string;
  photoDataUrl: string;
  isGroup: boolean;
  createdByUserId: string;
  canManage: boolean;
  isArchived: boolean;
  isMuted?: boolean;
  unreadCount: number;
  lastMessageAt: string;
  memberUserIds: string[];
  messages: InternalChatMessage[];
};

export type InternalChatModuleData = {
  currentUserId: string;
  users: InternalChatUser[];
  rooms: InternalChatRoom[];
  isPartial?: boolean;
  removedRoomIds?: string[];
  snapshotAt?: string;
  roomSnapshotTimes?: Record<string, string>;
  fullSnapshotAt?: string;
};

type OperationResult = { id?: string } | false;
type Props = {
  module: InternalChatModuleData;
  employees?: Array<{ id: string; email: string; birthDate: string | null }>;
  busy: boolean;
  canCreate: boolean;
  canEdit: boolean;
  operate: (
    payload: Record<string, unknown>,
    success: string,
  ) => Promise<OperationResult>;
  markRead: (roomId: string, readThroughMessageId: string) => Promise<void>;
  uploadAttachments: (
    roomId: string,
    files: File[],
    onUploaded?: (files: File[]) => void,
    replyToMessageId?: string,
  ) => Promise<boolean>;
  onOpenProfile: (userId: string) => void;
  initialRoomId?: string;
};
type Conversation = {
  key: string;
  name: string;
  photoDataUrl: string;
  isGroup: boolean;
  room?: InternalChatRoom;
  user?: InternalChatUser;
};

type ImageDraft = { id: string; file: File };

function mergeVisibleMessages(
  outgoing: InternalChatMessage[],
  older: InternalChatMessage[],
  current: InternalChatMessage[],
) {
  return [
    ...new Map(
      [...outgoing, ...older, ...current].map((message) => [
        message.id,
        message,
      ]),
    ).values(),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const stickers = [
  "😀",
  "😃",
  "😄",
  "😁",
  "😆",
  "😅",
  "😂",
  "🤣",
  "😊",
  "🙂",
  "🙃",
  "😉",
  "😍",
  "🥰",
  "😘",
  "😎",
  "🤓",
  "🧐",
  "🤩",
  "🥳",
  "😇",
  "🤗",
  "🤔",
  "🤫",
  "🤭",
  "🫡",
  "😴",
  "🥱",
  "😢",
  "😭",
  "🥹",
  "😮",
  "😲",
  "😱",
  "😬",
  "🙄",
  "😤",
  "😡",
  "😔",
  "😌",
  "🥺",
  "🤯",
  "😋",
  "😜",
  "🤪",
  "🤠",
  "🤑",
  "🤝",
  "👍",
  "👎",
  "👏",
  "🙌",
  "🙏",
  "💪",
  "👌",
  "✌️",
  "🤞",
  "🫶",
  "👋",
  "🤙",
  "❤️",
  "💙",
  "💚",
  "💛",
  "🧡",
  "💜",
  "🩷",
  "🤍",
  "🖤",
  "💔",
  "💕",
  "💯",
  "🔥",
  "✨",
  "⭐",
  "🌟",
  "🎉",
  "🎊",
  "🎂",
  "🎁",
  "🏆",
  "🥇",
  "🚀",
  "💡",
  "📌",
  "📝",
  "📚",
  "📅",
  "⏰",
  "✅",
  "❌",
  "⚠️",
  "☕",
  "🍕",
  "🍀",
  "🌞",
  "🌈",
  "💐",
  "🐶",
  "🐱",
  "🦷",
  "💻",
];

const messagePageSize = 100;
const messageTime = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});
const roomTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
});
const brasiliaMonthDay = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${month}-${day}`;
};

export default function InternalChatModule({
  module,
  employees = [],
  busy,
  canCreate,
  canEdit,
  operate,
  markRead,
  uploadAttachments,
  onOpenProfile,
  initialRoomId,
}: Props) {
  const [selection, setSelection] = useState({
    requestedRoomId: initialRoomId,
    key: initialRoomId ?? "",
  });
  const selectedKey =
    selection.requestedRoomId === initialRoomId
      ? selection.key
      : (initialRoomId ?? "");
  const setSelectedKey = (key: string) => {
    setSelection({ requestedRoomId: initialRoomId, key });
    setSendError("");
  };
  const [search, setSearch] = useState("");
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [expanded, setExpanded] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("chatView") ===
        "fullscreen",
  );
  const expandChat = (value: boolean) => {
    setExpanded(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("chatView", "fullscreen");
    else url.searchParams.delete("chatView");
    window.history.replaceState({}, "", url);
  };
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [expanded]);
  const [appearance, setAppearance] = useState(() => {
    try {
      return parseChatAppearance(
        typeof localStorage === "undefined"
          ? null
          : localStorage.getItem(chatAppearanceKey(module.currentUserId)),
      );
    } catch {
      return parseChatAppearance(null);
    }
  });
  const [olderMessages, setOlderMessages] = useState<
    Record<string, InternalChatMessage[]>
  >({});
  const [messageLimits, setMessageLimits] = useState<Record<string, number>>(
    {},
  );
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [messageJump, setMessageJump] = useState<{
    roomId: string;
    id: string;
  } | null>(null);
  const [messageFocus, setMessageFocus] = useState<{
    roomId: string;
    id: string;
  } | null>(null);
  const [locatingMessageId, setLocatingMessageId] = useState("");
  const messageContextRequest = useRef<AbortController | null>(null);
  useEffect(() => () => messageContextRequest.current?.abort(), []);
  const [historyExhausted, setHistoryExhausted] = useState<
    Record<string, boolean>
  >({});
  const [historyDays, setHistoryDays] = useState<Record<string, number>>({});
  const [drafts] = useState(createChatDraftStore);
  const [outgoing, setOutgoing] = useState<
    Array<InternalChatMessage & { conversationKey: string }>
  >([]);
  const [sending, setSending] = useState(false);
  const pendingMessageSequence = useRef(0);
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, InternalChatMessage | undefined>
  >({});
  const [imageDrafts, setImageDrafts] = useState<Record<string, ImageDraft[]>>(
    {},
  );
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [renamingGroup, setRenamingGroup] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  // Menu de 3 pontos do título (Expandir e Personalizar): fecha ao clicar fora ou com Esc.
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const chatMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!chatMenuOpen) return;
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !chatMenuRef.current?.contains(event.target as Node)
      )
        setChatMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [chatMenuOpen]);
  const [archivedView, setArchivedView] = useState(false);
  const [groupsOnly, setGroupsOnly] = useState(false);
  const selectedInitialRoom = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!initialRoomId || selectedInitialRoom.current === initialRoomId) return;
    const room = module.rooms.find((entry) => entry.id === initialRoomId);
    if (room) {
      selectedInitialRoom.current = initialRoomId;
      setGroupsOnly(false);
      setArchivedView(room.isArchived);
    }
  }, [initialRoomId, module.rooms]);
  const [managingMembers, setManagingMembers] = useState(false);
  const [stickersOpen, setStickersOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [todayInBrasilia, setTodayInBrasilia] = useState(brasiliaMonthDay);
  const [mediaPreview, setMediaPreview] = useState<{
    url: string;
    name: string;
    video: boolean;
  } | null>(null);
  const [pinnedConversationKeys, setPinnedConversationKeys] = useState<
    string[]
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(
        localStorage.getItem(
          `dontus:pinned-conversations:${module.currentUserId}`,
        ) || "[]",
      ) as string[];
    } catch {
      return [];
    }
  });
  const composerInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const gifInput = useRef<HTMLInputElement>(null);
  const groupPhotoInput = useRef<HTMLInputElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const messageContentRef = useRef<HTMLDivElement>(null);
  const historyScrollAnchor = useRef<{
    roomId: string;
    height: number;
    top: number;
  } | null>(null);
  const followingMessages = useRef(true);
  const scrolledRoom = useRef<string | undefined>(undefined);
  const sendingRef = useRef(false);
  const [sendError, setSendError] = useState("");

  const canCreateGroup =
    canCreate &&
    Boolean(
      module.users.find((user) => user.id === module.currentUserId)
        ?.isCoordinator,
    );
  const conversations = useMemo(
    () =>
      buildConversations(module, archivedView)
        .filter((entry) => !groupsOnly || entry.isGroup)
        .sort(
          (a, b) =>
            Number(pinnedConversationKeys.includes(b.key)) -
            Number(pinnedConversationKeys.includes(a.key)),
        ),
    [module, archivedView, groupsOnly, pinnedConversationKeys],
  );
  const presenceNow = useActivityClock();
  const filteredConversations = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return conversations.filter(
      (entry) =>
        !query ||
        `${entry.name} ${entry.user?.departmentName ?? ""}`
          .toLocaleLowerCase("pt-BR")
          .includes(query),
    );
  }, [conversations, search]);
  const effectiveSelectedKey = filteredConversations.some(
    (entry) => entry.key === selectedKey,
  )
    ? selectedKey
    : "";
  const selectedConversation = conversations.find(
    (entry) => entry.key === effectiveSelectedKey,
  );
  const selectedRoom = selectedConversation?.room;
  const selectedRoomId = selectedRoom?.id;
  const selectedRoomMessages = selectedRoom?.messages;
  useLayoutEffect(() => {
    if (effectiveSelectedKey && canCreate)
      composerInput.current?.focus({ preventScroll: true });
  }, [effectiveSelectedKey, canCreate]);
  const voice = useVoiceRecorder(effectiveSelectedKey);
  const publishTyping = useChatTypingPublisher(
    selectedRoom?.id,
    canCreate && voice.state !== "recording" && voice.state !== "requesting",
  );
  const pastedImages = imageDrafts[effectiveSelectedKey] ?? [];
  const visibleMessages = mergeVisibleMessages(
    outgoing.filter(
      (message) => message.conversationKey === effectiveSelectedKey,
    ),
    olderMessages[selectedRoomId || ""] || [],
    selectedRoomMessages || [],
  );
  const navigationMessages = useRef<{
    roomId?: string;
    messages: InternalChatMessage[];
  }>({ messages: [] });
  useLayoutEffect(() => {
    navigationMessages.current = {
      roomId: selectedRoomId,
      messages: visibleMessages,
    };
  });
  const messageLimit = messageLimits[selectedRoom?.id || ""] ?? messagePageSize;
  const latestVisibleMessageId = visibleMessages.at(-1)?.id;
  const messageWindow = chatMessageWindow(
    visibleMessages,
    messageLimit,
    messageFocus?.roomId === selectedRoom?.id ? messageFocus?.id : undefined,
  );
  const displayedMessages = messageWindow.messages;
  const firstDisplayedMessageId = displayedMessages[0]?.id;
  const hasEarlierMessages = messageWindow.hasEarlier;
  const jumpToMessage = useCallback(async (id: string) => {
    const { roomId, messages } = navigationMessages.current;
    if (!roomId) return;
    messageContextRequest.current?.abort();
    const controller = new AbortController();
    messageContextRequest.current = controller;
    setHistoryError("");
    try {
      if (!messages.some((message) => message.id === id)) {
        setLocatingMessageId(id);
        const response = await fetch(
          `/api/internal-chat?roomId=${encodeURIComponent(roomId)}&messageId=${encodeURIComponent(id)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(
            data.detail || "Não foi possível localizar a mensagem original.",
          );
        const context =
          (data as InternalChatModuleData).rooms.find(
            (room) => room.id === roomId,
          )?.messages || [];
        if (!context.some((message) => message.id === id))
          throw new Error(
            "A mensagem original não está mais disponível nesta conversa.",
          );
        if (controller.signal.aborted || scrolledRoom.current !== roomId)
          return;
        setOlderMessages((current) => ({
          ...current,
          [roomId]: mergeVisibleMessages([], current[roomId] || [], context),
        }));
      }
      if (controller.signal.aborted || scrolledRoom.current !== roomId) return;
      followingMessages.current = false;
      historyScrollAnchor.current = null;
      setMessageLimits((current) => ({
        ...current,
        [roomId]: messagePageSize,
      }));
      setMessageFocus({ roomId, id });
      setMessageJump({ roomId, id });
      setPinnedOpen(false);
    } catch (error) {
      if (!controller.signal.aborted && scrolledRoom.current === roomId)
        setHistoryError(
          error instanceof Error
            ? error.message
            : "Não foi possível localizar a mensagem original.",
        );
    } finally {
      if (messageContextRequest.current === controller)
        setLocatingMessageId("");
    }
  }, []);
  useLayoutEffect(() => {
    if (!messageJump || messageJump.roomId !== selectedRoom?.id) return;
    const element = messagesRef.current?.querySelector<HTMLElement>(
      `[data-chat-message-id="${CSS.escape(messageJump.id)}"]`,
    );
    if (!element) return;
    followingMessages.current = false;
    element.scrollIntoView({ block: "center", behavior: "smooth" });
    element.tabIndex = -1;
    element.focus({ preventScroll: true });
  }, [messageJump, selectedRoom?.id, messageLimit]);
  useEffect(() => {
    if (!messageJump) return;
    const timeout = window.setTimeout(() => {
      setMessageJump(null);
    }, 2000);
    return () => window.clearTimeout(timeout);
  }, [messageJump]);
  useLayoutEffect(() => {
    const anchor = historyScrollAnchor.current;
    const container = messagesRef.current;
    if (anchor && container && anchor.roomId === selectedRoom?.id) {
      container.scrollTo({
        top: anchor.top + container.scrollHeight - anchor.height,
        behavior: "instant",
      });
      historyScrollAnchor.current = null;
    }
  }, [
    selectedRoom?.id,
    messageLimit,
    displayedMessages.length,
    firstDisplayedMessageId,
  ]);
  const replyDraft = replyDrafts[effectiveSelectedKey];
  const replyMessage = replyDraft
    ? (visibleMessages.find((entry) => entry.id === replyDraft.id) ??
      replyDraft)
    : undefined;
  const replyToMessageId =
    replyMessage && !replyMessage.deletedAt ? replyMessage.id : undefined;
  const clearReply = (key: string, id: string | undefined) =>
    setReplyDrafts((current) =>
      current[key]?.id === id ? { ...current, [key]: undefined } : current,
    );
  const selectReply = useLatestChatCallback((entry: InternalChatMessage) => {
    setReplyDrafts((current) => ({
      ...current,
      [effectiveSelectedKey]: entry,
    }));
    composerInput.current?.focus({ preventScroll: true });
  });
  const loadOlderMessages = async () => {
    if (!selectedRoom || historyLoading) return;
    const roomId = selectedRoom.id;
    const container = messagesRef.current;
    const preserveScroll = () => {
      if (container && scrolledRoom.current === roomId)
        historyScrollAnchor.current = {
          roomId,
          height: container.scrollHeight,
          top: container.scrollTop,
        };
    };
    if (hasEarlierMessages) {
      preserveScroll();
      setMessageLimits((current) => ({
        ...current,
        [roomId]: messageLimit + messagePageSize,
      }));
      return;
    }
    const days = (historyDays[roomId] || 30) + 30;
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const response = await fetch(
        `/api/internal-chat?historyDays=${days}&roomId=${encodeURIComponent(roomId)}`,
        { cache: "no-store" },
      );
      if (!response.ok)
        throw new Error("Não foi possível carregar mensagens antigas.");
      const data = (await response.json()) as InternalChatModuleData;
      const messages =
        data.rooms.find((room) => room.id === roomId)?.messages || [];
      preserveScroll();
      setOlderMessages((current) => ({
        ...current,
        [roomId]: mergeVisibleMessages([], current[roomId] || [], messages),
      }));
      setMessageLimits((current) => ({
        ...current,
        [roomId]: messageLimit + messagePageSize,
      }));
      setHistoryDays((current) => ({ ...current, [roomId]: days }));
      if (days >= 36500)
        setHistoryExhausted((current) => ({ ...current, [roomId]: true }));
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : "Erro ao carregar mensagens.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };
  const lastSeenMessageId = visibleMessages.findLast(
    (entry) =>
      entry.senderUserId === module.currentUserId &&
      entry.seenAt &&
      !entry.deletedAt,
  )?.id;
  const unreadTotals = useMemo(
    () => chatUnreadTotals(module.rooms),
    [module.rooms],
  );
  const pinnedMessages =
    selectedRoom?.messages.filter(
      (entry) => entry.isPinned && !entry.deletedAt,
    ) ?? [];
  const employeeBirthdays = useMemo(() => {
    const values = new Map<string, string>();
    employees.forEach((employee) => {
      if (!employee.birthDate) return;
      values.set(employee.id, employee.birthDate);
      values.set(
        employee.email.trim().toLocaleLowerCase("pt-BR"),
        employee.birthDate,
      );
    });
    return values;
  }, [employees]);
  const userHasBirthdayToday = (user?: InternalChatUser) => {
    if (!user) return false;
    const birthDate =
      employeeBirthdays.get(user.id) ??
      employeeBirthdays.get(user.email.trim().toLocaleLowerCase("pt-BR"));
    return birthDate?.slice(5, 10) === todayInBrasilia;
  };

  useLayoutEffect(() => {
    const messages = messagesRef.current;
    if (!messages) return;
    const roomChanged = scrolledRoom.current !== selectedRoom?.id;
    scrolledRoom.current = selectedRoom?.id;
    followingMessages.current = syncChatEnd(
      messages,
      followingMessages.current,
      roomChanged,
    );
  }, [effectiveSelectedKey, selectedRoom?.id, latestVisibleMessageId]);

  useLayoutEffect(() => {
    const messages = messagesRef.current;
    const content = messageContentRef.current;
    if (!messages || !content) return;
    const observer = new ResizeObserver(() => {
      syncChatEnd(messages, followingMessages.current, false);
    });
    observer.observe(messages);
    observer.observe(content);
    return () => observer.disconnect();
  }, [effectiveSelectedKey]);

  useEffect(() => {
    const container = messagesRef.current;
    const readVisibleRoom = () => {
      if (!container) return;
      const lastMessage = selectedRoom?.messages.at(-1);
      if (
        !messageWindow.focused &&
        !document.hidden &&
        document.hasFocus() &&
        isCloseToChatEnd(container) &&
        selectedRoom?.unreadCount &&
        lastMessage
      )
        void markRead(selectedRoom.id, lastMessage.id);
    };
    const handleScroll = () => {
      if (!container) return;
      followingMessages.current =
        !messageWindow.focused && isCloseToChatEnd(container);
      readVisibleRoom();
    };
    readVisibleRoom();
    document.addEventListener("visibilitychange", readVisibleRoom);
    window.addEventListener("focus", readVisibleRoom);
    container?.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", readVisibleRoom);
      window.removeEventListener("focus", readVisibleRoom);
      container?.removeEventListener("scroll", handleScroll);
    };
  }, [
    markRead,
    selectedRoom?.id,
    selectedRoom?.unreadCount,
    selectedRoom?.messages,
    messageWindow.focused,
  ]);

  useEffect(() => {
    const timer = window.setInterval(
      () => setTodayInBrasilia(brasiliaMonthDay()),
      60_000,
    );
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const open = () => setAppearanceOpen(true);
    window.addEventListener("dontus:chat-appearance", open);
    return () => window.removeEventListener("dontus:chat-appearance", open);
  }, []);

  const toggleConversationPin = () => {
    if (!selectedConversation) return;
    setPinnedConversationKeys((current) => {
      const next = current.includes(selectedConversation.key)
        ? current.filter((entry) => entry !== selectedConversation.key)
        : [selectedConversation.key, ...current];
      localStorage.setItem(
        `dontus:pinned-conversations:${module.currentUserId}`,
        JSON.stringify(next),
      );
      return next;
    });
  };

  const ensureRoom = async () => {
    if (selectedConversation?.room) return selectedConversation.room.id;
    if (!selectedConversation?.user) return "";
    const result = await operate(
      {
        action: "createInternalChatRoom",
        name: "",
        photoDataUrl: "",
        isGroup: false,
        memberUserIds: [selectedConversation.user.id],
      },
      "Conversa iniciada com sucesso.",
    );
    if (!result || !result.id) return "";
    const roomId = result.id;
    setImageDrafts((current) => {
      const drafts = current[effectiveSelectedKey];
      if (!drafts?.length) return current;
      const next = {
        ...current,
        [roomId]: [...(current[roomId] ?? []), ...drafts],
      };
      delete next[effectiveSelectedKey];
      return next;
    });
    drafts.move(effectiveSelectedKey, roomId);
    setSelectedKey(result.id);
    return result.id;
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    publishTyping(false);
    const message = drafts.get(effectiveSelectedKey);
    const body = message.trim();
    const submittedMentions = drafts.getMentions(effectiveSelectedKey);
    const leading = message.length - message.trimStart().length;
    const mentions = submittedMentions.map((mention) => ({
      ...mention,
      start: mention.start - leading,
    }));
    if (
      !canCreate ||
      busy ||
      !selectedConversation ||
      (!body && !pastedImages.length) ||
      sendingRef.current
    )
      return;
    const conversationKey = effectiveSelectedKey;
    const submittedDraft = message;
    const initialRoomId = selectedRoom?.id ?? "";
    let resolvedRoomId = "";
    let textSent = !body;
    // Focus only at submission; completion must not take focus from another control.
    composerInput.current?.focus({ preventScroll: true });
    if (body) drafts.set(conversationKey, "");
    sendingRef.current = true;
    setSending(true);
    const pendingId = body ? `pending:${++pendingMessageSequence.current}` : "";
    if (body) {
      const self = module.users.find(
        (user) => user.id === module.currentUserId,
      );
      setOutgoing((current) => [
        ...current.filter(
          (message) =>
            message.pending ||
            !module.rooms.some((room) =>
              room.messages.some((saved) => saved.id === message.id),
            ),
        ),
        {
          id: pendingId,
          conversationKey,
          roomId: initialRoomId,
          senderUserId: module.currentUserId,
          senderName: self?.name || "Você",
          senderPhotoDataUrl: self?.photoDataUrl || "",
          senderIsCoordinator: self?.isCoordinator || false,
          type: "text",
          body,
          mentions,
          replyTo: replyMessage
            ? {
                id: replyMessage.id,
                senderName: replyMessage.senderName,
                type: replyMessage.type,
                body: replyMessage.body,
                fileName: replyMessage.fileName,
                deletedAt: replyMessage.deletedAt,
              }
            : null,
          fileName: "",
          contentType: "",
          hasAttachment: false,
          isPinned: false,
          createdAt: new Date().toISOString(),
          receiptState: "sent",
          pending: true,
        },
      ]);
    }
    setSendError("");
    try {
      const roomId = await ensureRoom();
      resolvedRoomId = roomId;
      if (!roomId) {
        setSendError("Não foi possível iniciar a conversa. Tente novamente.");
        return;
      }
      if (body)
        setOutgoing((current) =>
          current.map((message) =>
            message.id === pendingId
              ? { ...message, roomId, conversationKey: roomId }
              : message,
          ),
        );
      if (pastedImages.length) {
        if (
          !(await uploadAttachments(
            roomId,
            pastedImages.map((image) => image.file),
            (files) => {
              const sent = new Set(
                pastedImages
                  .filter((image) => files.includes(image.file))
                  .map((image) => image.id),
              );
              setImageDrafts((current) => ({
                ...current,
                [conversationKey]: (current[conversationKey] ?? []).filter(
                  (image) => !sent.has(image.id),
                ),
                [roomId]: (current[roomId] ?? []).filter(
                  (image) => !sent.has(image.id),
                ),
              }));
            },
            replyToMessageId,
          ))
        ) {
          setSendError(
            "Não foi possível concluir o envio. As imagens não enviadas continuam selecionadas para tentar novamente.",
          );
          return;
        }
        if (!body) clearReply(conversationKey, replyToMessageId);
        const sent = new Set(pastedImages.map((image) => image.id));
        setImageDrafts((current) => ({
          ...current,
          [conversationKey]: (current[conversationKey] ?? []).filter(
            (image) => !sent.has(image.id),
          ),
          [roomId]: (current[roomId] ?? []).filter(
            (image) => !sent.has(image.id),
          ),
        }));
      }
      if (body) {
        const result = await operate(
          {
            action: "sendInternalChatMessage",
            chatMessageDelta: true,
            roomId,
            body,
            mentions,
            messageType: "text",
            replyToMessageId,
          },
          "Mensagem enviada.",
        );
        textSent = Boolean(result);
        if (result) {
          setOutgoing((current) =>
            current.map((message) =>
              message.id === pendingId
                ? { ...message, id: result.id || pendingId, pending: false }
                : message,
            ),
          );
          clearReply(conversationKey, replyToMessageId);
        }
        if (!result)
          setSendError(
            "Não foi possível enviar a mensagem. O texto foi mantido para tentar novamente.",
          );
      }
    } catch {
      setSendError("Não foi possível enviar a mensagem. Tente novamente.");
    } finally {
      if (!textSent) {
        setOutgoing((current) =>
          current.filter((message) => message.id !== pendingId),
        );
        drafts.restore(
          resolvedRoomId || conversationKey,
          submittedDraft,
          submittedMentions,
        );
      }
      setSending(false);
      sendingRef.current = false;
    }
  };

  const pasteImages = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const images = clipboardImages(event.clipboardData);
    if (!images.length) return;
    event.preventDefault();
    if (!canCreate || busy || sendingRef.current) return;
    const accepted = images.filter((file) => file.size > 0);
    const capacity = Math.max(0, 10 - pastedImages.length);
    setSendError(
      accepted.length !== images.length
        ? "Imagens vazias ou inválidos não podem ser enviadas."
        : accepted.length > capacity
          ? "É permitido preparar até 10 imagens por envio."
          : "",
    );
    const drafts = accepted.slice(0, capacity).map((file, index) => ({
      id:
        typeof globalThis.crypto?.randomUUID === "function"
          ? globalThis.crypto.randomUUID()
          : `pasted-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
      file,
    }));
    setImageDrafts((current) => ({
      ...current,
      [effectiveSelectedKey]: [
        ...(current[effectiveSelectedKey] ?? []),
        ...drafts,
      ].slice(0, 10),
    }));
  };

  const sendSticker = async (sticker: string) => {
    if (!canCreate || !selectedConversation || sendingRef.current) return;
    sendingRef.current = true;
    try {
      const roomId = await ensureRoom();
      if (!roomId) return;
      const result = await operate(
        {
          action: "sendInternalChatMessage",
          roomId,
          body: sticker,
          messageType: "sticker",
          replyToMessageId,
        },
        "Figurinha enviada.",
      );
      if (result) {
        setStickersOpen(false);
        clearReply(effectiveSelectedKey, replyToMessageId);
      }
    } finally {
      sendingRef.current = false;
    }
  };

  const reactMessage = useLatestChatCallback(
    async (message: InternalChatMessage, emoji: string, reacted: boolean) =>
      Boolean(
        await operate(
          {
            action: "setInternalChatMessageReaction",
            roomId: message.roomId,
            id: message.id,
            emoji,
            reacted,
          },
          reacted ? "Reação adicionada." : "Reação removida.",
        ),
      ),
  );
  const editMessage = useLatestChatCallback(
    async (message: InternalChatMessage, body: string) =>
      Boolean(
        await operate(
          {
            action: "editInternalChatMessage",
            roomId: message.roomId,
            id: message.id,
            body,
            version: message.version ?? 1,
          },
          "Mensagem editada.",
        ),
      ),
  );
  const deleteMessage = useLatestChatCallback(
    async (message: InternalChatMessage) => {
      await operate(
        {
          action: "deleteInternalChatMessage",
          roomId: message.roomId,
          id: message.id,
          version: message.version ?? 1,
        },
        "Mensagem excluída.",
      );
    },
  );
  const createPoll = async (question: string, options: string[]) => {
    if (!canCreate || !selectedRoom?.isGroup) return;
    const result = await operate(
      {
        action: "createInternalChatPoll",
        roomId: selectedRoom.id,
        pollQuestion: question,
        pollOptions: options,
        replyToMessageId,
      },
      "Enquete enviada ao grupo.",
    );
    if (result) {
      setPollOpen(false);
      clearReply(effectiveSelectedKey, replyToMessageId);
    }
  };

  const votePoll = useLatestChatCallback(
    async (messageId: string, optionIndex: number) => {
      if (!canCreate || !selectedRoom?.isGroup) return;
      await operate(
        {
          action: "voteInternalChatPoll",
          roomId: selectedRoom.id,
          id: messageId,
          pollOptionIndex: optionIndex,
        },
        "Voto registrado.",
      );
    },
  );

  const togglePin = useLatestChatCallback(
    async (entry: InternalChatMessage) => {
      if (!canEdit || !selectedRoom?.isGroup) return;
      await operate(
        {
          action: "setInternalChatMessagePinned",
          roomId: selectedRoom.id,
          id: entry.id,
          pinned: !entry.isPinned,
        },
        entry.isPinned ? "Mensagem desafixada." : "Mensagem fixada no grupo.",
      );
    },
  );

  const upload = async (files: FileList | File[] | null): Promise<boolean> => {
    if (
      !canCreate ||
      !selectedConversation ||
      !files?.length ||
      sendingRef.current
    )
      return false;
    sendingRef.current = true;
    setSendError("");
    try {
      const roomId = await ensureRoom();
      if (!roomId) return false;
      const accepted = Array.from(files).filter((file) => file.size > 0);
      if (accepted.length !== files.length)
        setSendError(
          "Arquivos vazios ou maiores que 50 MB não podem ser enviados.",
        );
      const sent =
        accepted.length > 0 &&
        (await uploadAttachments(
          roomId,
          accepted,
          undefined,
          replyToMessageId,
        ));
      if (sent) clearReply(effectiveSelectedKey, replyToMessageId);
      return sent;
    } catch {
      setSendError("Não foi possível enviar o arquivo. Tente novamente.");
      return false;
    } finally {
      if (fileInput.current) fileInput.current.value = "";
      if (gifInput.current) gifInput.current.value = "";
      sendingRef.current = false;
    }
  };

  const archive = async () => {
    if (!selectedRoom) return;
    const nextArchived = !selectedRoom.isArchived;
    const result = await operate(
      {
        action: "setInternalChatRoomArchived",
        roomId: selectedRoom.id,
        archived: nextArchived,
      },
      nextArchived
        ? "Conversa arquivada com sucesso."
        : "Conversa restaurada com sucesso.",
    );
    if (result) setSelectedKey("");
  };

  const updateGroupPhoto = async (file?: File) => {
    if (!selectedRoom?.isGroup || !selectedRoom.canManage || !file) return;
    const photoDataUrl = await readImage(file);
    if (!photoDataUrl) return;
    await operate(
      {
        action: "updateInternalChatGroup",
        roomId: selectedRoom.id,
        name: selectedRoom.name,
        photoDataUrl,
      },
      "Foto do grupo atualizada com sucesso.",
    );
    if (groupPhotoInput.current) groupPhotoInput.current.value = "";
  };

  return (
    <div
      className={`internal-chat-page ${expanded ? "internal-chat-expanded" : ""}`}
    >
      <section
        className={`internal-chat-shell ${selectedKey ? "show-conversation" : ""}`}
      >
        <aside className="internal-chat-sidebar">
          <div className="internal-chat-sidebar-head">
            <h1>Chat interno</h1>
            <div className="internal-chat-sidebar-tools">
              {canCreateGroup && (
                <button
                  type="button"
                  className="internal-chat-compose"
                  onClick={() => setCreatingGroup(true)}
                  aria-label="Novo grupo"
                  title="Novo grupo"
                >
                  <SquarePen size={20} />
                </button>
              )}
              <div className="internal-chat-menu" ref={chatMenuRef}>
                <button
                  type="button"
                  className="internal-chat-compose internal-chat-menu-button"
                  onClick={() => setChatMenuOpen((open) => !open)}
                  aria-label="Opções do chat"
                  aria-haspopup="menu"
                  aria-expanded={chatMenuOpen}
                  title="Opções do chat"
                >
                  <Ellipsis size={20} />
                </button>
                {chatMenuOpen && (
                  <div
                    className="internal-chat-menu-list"
                    role="menu"
                    aria-label="Opções do chat"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="chat-expand-button"
                      onClick={() => {
                        setChatMenuOpen(false);
                        expandChat(!expanded);
                      }}
                    >
                      {expanded ? (
                        <ArrowLeft size={16} />
                      ) : (
                        <Maximize2 size={16} />
                      )}
                      {expanded ? "Voltar" : "Expandir chat"}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="chat-appearance-open"
                      onClick={() => {
                        setChatMenuOpen(false);
                        setAppearanceOpen(true);
                      }}
                    >
                      <Settings size={16} />
                      Personalizar chat
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="internal-chat-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar pessoa ou grupo"
              aria-label="Buscar pessoa ou grupo"
            />
          </div>
          <div
            className="internal-chat-list-filters"
            role="group"
            aria-label="Conversas arquivadas"
          >
            <button
              type="button"
              className={archivedView ? "active" : ""}
              aria-pressed={archivedView}
              onClick={() => setArchivedView((value) => !value)}
            >
              <Archive size={16} />
              Arquivadas
              <UnreadBadge count={unreadTotals.archived} />
            </button>
          </div>
          <div className="internal-chat-list-label">
            <span>{archivedView ? "ARQUIVADAS" : "CONVERSAS"}</span>
            <button
              type="button"
              className={`internal-chat-groups-toggle${groupsOnly ? " active" : ""}`}
              aria-pressed={groupsOnly}
              onClick={() => setGroupsOnly((value) => !value)}
              title="Mostrar somente grupos"
            >
              <UsersRound size={13} />
              Só grupos
              <UnreadBadge count={unreadTotals.groups} />
            </button>
          </div>
          <span className="sr-only" role="status" aria-atomic="true">
            {unreadTotals.conversations} mensagens não lidas em conversas,{" "}
            {unreadTotals.groups} em grupos e {unreadTotals.archived} em
            arquivadas.
          </span>
          <div className="internal-chat-room-list">
            {filteredConversations.length === 0 && (
              <div className="internal-chat-empty-list">
                <Archive size={24} />
                <span>
                  {archivedView
                    ? "Nenhuma conversa arquivada."
                    : "Nenhum colaborador encontrado."}
                </span>
              </div>
            )}
            {filteredConversations.map((entry) => {
              const last = entry.room?.messages.at(-1);
              return (
                <button
                  className={`internal-chat-room ${effectiveSelectedKey === entry.key ? "active" : ""}`}
                  onClick={() => {
                    messageContextRequest.current?.abort();
                    setMessageFocus(null);
                    setSelectedKey(entry.key);
                    if (entry.key === effectiveSelectedKey)
                      composerInput.current?.focus({ preventScroll: true });
                  }}
                  key={entry.key}
                >
                  <span className="internal-chat-avatar-wrap">
                    <Avatar
                      name={entry.name}
                      photo={entry.photoDataUrl}
                      group={entry.isGroup}
                    />
                    {entry.user && (
                      <PresenceDot user={entry.user} now={presenceNow} />
                    )}
                  </span>
                  <span className="internal-chat-room-copy">
                    <strong>
                      {userHasBirthdayToday(entry.user) && (
                        <BirthdayGift name={entry.name} />
                      )}
                      {pinnedConversationKeys.includes(entry.key) && (
                        <Pin size={12} />
                      )}
                      <span>{entry.name}</span>
                    </strong>
                    <small>
                      {last
                        ? messagePreview(last)
                        : entry.isGroup
                          ? "Grupo privado"
                          : entry.user?.jobTitle ||
                            entry.user?.departmentName ||
                            "Inicie uma conversa"}
                    </small>
                  </span>
                  <span className="internal-chat-room-meta">
                    {entry.room && (
                      <time>
                        {chatListDateLabel(
                          entry.room.lastMessageAt,
                          presenceNow,
                        )}
                      </time>
                    )}
                    {!!entry.room?.unreadCount && (
                      <b>{entry.room.unreadCount}</b>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <main
          className="internal-chat-conversation"
          style={chatAppearanceStyle(appearance) as CSSProperties}
        >
          {!selectedConversation ? (
            <>
              <div className="internal-chat-welcome">
                <ChatEmptyIllustration />
                <h2>Vamos conversar?</h2>
                <p>
                  Selecione uma pessoa ou grupo na lista ao lado.
                  <br />A conversa começa quando você envia a primeira mensagem.
                </p>
              </div>
              <div className="internal-chat-privacy">
                <LockKeyhole size={14} />
                <span>Conversas privadas entre os participantes</span>
              </div>
            </>
          ) : (
            <>
              <header
                className="internal-chat-conversation-head"
                data-reminder-entity-id={
                  selectedConversation.user
                    ? `user:${selectedConversation.user.id}`
                    : selectedConversation.key
                }
              >
                <button
                  type="button"
                  className="internal-chat-back internal-chat-head-tool"
                  onClick={() => setSelectedKey("")}
                  aria-label="Voltar às conversas"
                  title="Voltar às conversas"
                >
                  <ArrowLeft size={19} />
                </button>
                <span
                  className="internal-chat-group-photo-wrap"
                  role={selectedConversation.user ? "button" : undefined}
                  tabIndex={selectedConversation.user ? 0 : undefined}
                  onClick={() =>
                    selectedConversation.user &&
                    onOpenProfile(selectedConversation.user.id)
                  }
                  onKeyDown={(event) => {
                    if (
                      selectedConversation.user &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      onOpenProfile(selectedConversation.user.id);
                    }
                  }}
                >
                  <Avatar
                    name={selectedConversation.name}
                    photo={selectedConversation.photoDataUrl}
                    group={selectedConversation.isGroup}
                    coordinator={selectedConversation.user?.isCoordinator}
                  />
                  {selectedRoom?.isGroup &&
                    selectedRoom.canManage &&
                    canEdit && (
                      <>
                        <input
                          ref={groupPhotoInput}
                          hidden
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(event) =>
                            void updateGroupPhoto(event.target.files?.[0])
                          }
                        />
                        <button
                          type="button"
                          onClick={() => groupPhotoInput.current?.click()}
                          aria-label="Alterar foto do grupo"
                          title="Alterar foto do grupo"
                        >
                          <Camera size={11} />
                        </button>
                      </>
                    )}
                </span>
                <div
                  role={
                    selectedConversation.user || selectedRoom?.isGroup
                      ? "button"
                      : undefined
                  }
                  tabIndex={
                    selectedConversation.user || selectedRoom?.isGroup
                      ? 0
                      : undefined
                  }
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      if (selectedConversation.user)
                        onOpenProfile(selectedConversation.user.id);
                      else if (selectedRoom?.isGroup)
                        setParticipantsOpen((value) => !value);
                    }
                  }}
                  className={
                    selectedConversation.user
                      ? "internal-chat-profile-link"
                      : selectedRoom?.isGroup
                        ? "internal-chat-group-profile-link"
                        : ""
                  }
                  onClick={() =>
                    selectedConversation.user
                      ? onOpenProfile(selectedConversation.user.id)
                      : selectedRoom?.isGroup &&
                        setParticipantsOpen((value) => !value)
                  }
                >
                  <h2>
                    {userHasBirthdayToday(selectedConversation.user) && (
                      <BirthdayGift name={selectedConversation.name} />
                    )}
                    {selectedConversation.name}
                    {selectedConversation.user && (
                      <PresenceBadge
                        user={selectedConversation.user}
                        now={presenceNow}
                      />
                    )}
                    {selectedConversation.user?.isCoordinator && (
                      <SupervisorBadge />
                    )}
                  </h2>
                  <p
                    title={
                      selectedConversation.isGroup
                        ? "Ver participantes"
                        : "Ver perfil"
                    }
                  >
                    <LockKeyhole size={12} aria-hidden="true" /> Privado ·{" "}
                    {selectedConversation.isGroup
                      ? `${selectedRoom?.memberUserIds.length ?? 0} participantes`
                      : selectedConversation.user?.jobTitle || "Ver perfil"}
                  </p>
                </div>
                {selectedRoom?.isGroup && (
                  <button
                    type="button"
                    className={`internal-chat-head-tool ${pinnedOpen ? "active" : ""}`}
                    onClick={() => setPinnedOpen((value) => !value)}
                    title="Mensagens fixadas"
                  >
                    <Bookmark size={17} />
                    {pinnedMessages.length > 0 && (
                      <b>{pinnedMessages.length}</b>
                    )}
                  </button>
                )}
                {selectedRoom && (
                  <button
                    type="button"
                    className="internal-chat-head-tool"
                    aria-pressed={Boolean(selectedRoom.isMuted)}
                    disabled={busy}
                    aria-label={
                      selectedRoom.isMuted
                        ? "Ativar notificações da conversa"
                        : "Silenciar conversa"
                    }
                    title={
                      selectedRoom.isMuted
                        ? "Ativar notificações"
                        : "Silenciar conversa ou grupo"
                    }
                    onClick={() =>
                      void operate(
                        {
                          action: "setInternalChatRoomMuted",
                          roomId: selectedRoom.id,
                          muted: !selectedRoom.isMuted,
                        },
                        selectedRoom.isMuted
                          ? "Notificações ativadas."
                          : "Conversa silenciada.",
                      )
                    }
                  >
                    {selectedRoom.isMuted ? (
                      <BellOff size={18} />
                    ) : (
                      <Bell size={18} />
                    )}
                  </button>
                )}
                <ChatRoomMenu
                  key={selectedConversation.key}
                  items={[
                    {
                      key: "pin",
                      label: pinnedConversationKeys.includes(
                        selectedConversation.key,
                      )
                        ? "Desafixar conversa"
                        : "Fixar conversa",
                      icon: pinnedConversationKeys.includes(
                        selectedConversation.key,
                      ) ? (
                        <PinOff size={16} />
                      ) : (
                        <Pin size={16} />
                      ),
                      onSelect: toggleConversationPin,
                    },
                    {
                      key: "reminder",
                      label: "Lembrar",
                      icon: <BellRing size={16} />,
                      onSelect: () =>
                        openReminderComposer({
                          module: "internalChat",
                          title: `Enviar mensagem: ${selectedConversation.name}`,
                        }),
                    },
                    ...(selectedRoom && canEdit
                      ? [
                          {
                            key: "archive",
                            label: selectedRoom.isArchived
                              ? "Restaurar conversa"
                              : "Arquivar conversa",
                            icon: selectedRoom.isArchived ? (
                              <ArchiveRestore size={16} />
                            ) : (
                              <Archive size={16} />
                            ),
                            onSelect: () => void archive(),
                          },
                        ]
                      : []),
                  ]}
                />
              </header>
              {selectedRoom?.isGroup && pinnedOpen && (
                <div className="internal-chat-pinned-panel">
                  <header>
                    <span>
                      <Bookmark size={14} /> Mensagens fixadas
                    </span>
                    <button type="button" onClick={() => setPinnedOpen(false)}>
                      <X size={14} />
                    </button>
                  </header>
                  {pinnedMessages.length ? (
                    pinnedMessages.map((entry) => (
                      <article key={entry.id}>
                        <button
                          type="button"
                          onClick={() => void jumpToMessage(entry.id)}
                          aria-label={`Ir para mensagem fixada de ${entry.senderName}`}
                        >
                          <b>{entry.senderName}</b>
                          <span>{messagePreview(entry)}</span>
                          <time>
                            {roomTime.format(new Date(entry.createdAt))}
                          </time>
                        </button>
                      </article>
                    ))
                  ) : (
                    <p>Nenhuma mensagem foi fixada neste grupo.</p>
                  )}
                </div>
              )}
              {selectedRoom?.isGroup && participantsOpen && (
                <div className="internal-chat-participants-panel">
                  <header>
                    <span>
                      <UsersRound size={15} /> Participantes (
                      {selectedRoom.memberUserIds.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setParticipantsOpen(false)}
                      aria-label="Fechar participantes"
                    >
                      <X size={14} />
                    </button>
                  </header>
                  {selectedRoom.canManage &&
                    (canEdit ||
                      selectedRoom.createdByUserId ===
                        module.currentUserId) && (
                      <div className="internal-chat-group-name-editor">
                        {renamingGroup === selectedRoom.id ? (
                          <form
                            onSubmit={async (event) => {
                              event.preventDefault();
                              const name = groupName.trim();
                              if (name.length < 2 || name.length > 120 || busy)
                                return;
                              const result = await operate(
                                {
                                  action: "updateInternalChatGroup",
                                  roomId: selectedRoom.id,
                                  name,
                                },
                                "Nome do grupo atualizado.",
                              );
                              if (result) setRenamingGroup(null);
                            }}
                          >
                            <label>
                              Nome do grupo
                              <input
                                autoFocus
                                required
                                minLength={2}
                                maxLength={120}
                                value={groupName}
                                onChange={(event) =>
                                  setGroupName(event.target.value)
                                }
                              />
                            </label>
                            <button
                              type="submit"
                              disabled={busy || groupName.trim().length < 2}
                            >
                              <Check size={16} /> Salvar nome
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingGroup(null)}
                            >
                              Cancelar
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setGroupName(selectedRoom.name);
                              setRenamingGroup(selectedRoom.id);
                            }}
                          >
                            <Pencil size={16} /> Editar nome do grupo
                          </button>
                        )}
                      </div>
                    )}
                  <div>
                    {selectedRoom.memberUserIds.map((userId) => {
                      const person = module.users.find(
                        (user) => user.id === userId,
                      );
                      return (
                        <div
                          className="internal-chat-participant-row"
                          key={userId}
                        >
                          <button
                            type="button"
                            onClick={() => person && onOpenProfile(person.id)}
                          >
                            <Avatar
                              name={person?.name || "Colaborador"}
                              photo={person?.photoDataUrl}
                              coordinator={person?.isCoordinator}
                            />
                            <span>
                              <strong>
                                {person?.name || "Colaborador removido"}
                              </strong>
                              <small>
                                {person?.jobTitle ||
                                  person?.departmentName ||
                                  "Participante"}
                              </small>
                            </span>
                          </button>
                          {selectedRoom.canManage &&
                            canEdit &&
                            userId !== module.currentUserId && (
                              <button
                                type="button"
                                className="participant-remove"
                                aria-label={`Remover ${person?.name || "participante"}`}
                                disabled={busy}
                                onClick={() =>
                                  void operate(
                                    {
                                      action: "removeInternalChatMember",
                                      roomId: selectedRoom.id,
                                      id: userId,
                                    },
                                    "Participante removido.",
                                  )
                                }
                              >
                                <X size={15} />
                              </button>
                            )}
                        </div>
                      );
                    })}
                  </div>
                  <small>
                    Novos participantes visualizam somente mensagens enviadas
                    após a entrada no grupo.
                  </small>
                  <footer>
                    {selectedRoom.canManage && canEdit && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setManagingMembers(true)}
                      >
                        <Plus size={15} />
                        Adicionar participantes
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void operate(
                          {
                            action: "leaveInternalChatGroup",
                            roomId: selectedRoom.id,
                          },
                          "Você saiu do grupo.",
                        ).then((result) => {
                          if (result) {
                            setParticipantsOpen(false);
                            setSelectedKey("");
                          }
                        })
                      }
                    >
                      <LogOut size={15} />
                      Sair do grupo
                    </button>
                  </footer>
                </div>
              )}
              <div className="internal-chat-history">
                {messageWindow.focused && (
                  <div className="internal-chat-jump-tools">
                    <span>Exibindo a mensagem original</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMessageFocus(null);
                        setMessageJump(null);
                        followingMessages.current = true;
                        setMessageLimits((current) => ({
                          ...current,
                          [selectedRoom!.id]: messagePageSize,
                        }));
                        requestAnimationFrame(() =>
                          messagesRef.current?.scrollTo({
                            top: messagesRef.current.scrollHeight,
                            behavior: "smooth",
                          }),
                        );
                      }}
                    >
                      Voltar às mensagens recentes
                    </button>
                  </div>
                )}
                <div className="internal-chat-messages" ref={messagesRef}>
                  <div
                    className="internal-chat-message-content"
                    ref={messageContentRef}
                  >
                    {sendError && <p role="alert">{sendError}</p>}
                    {selectedRoom &&
                      (hasEarlierMessages ||
                        !historyExhausted[selectedRoom.id]) && (
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={historyLoading}
                          onClick={() => void loadOlderMessages()}
                        >
                          {historyLoading
                            ? "Carregando..."
                            : hasEarlierMessages
                              ? "Mostrar mensagens anteriores"
                              : "Carregar mais conversas (30 dias anteriores)"}
                        </button>
                      )}
                    {historyError && <p role="alert">{historyError}</p>}
                    {locatingMessageId && (
                      <p role="status">Localizando mensagem original...</p>
                    )}
                    {!visibleMessages.length && (
                      <div className="internal-chat-first-message">
                        <SmilePlus size={23} />
                        <strong>Diga olá!</strong>
                        <span>
                          Envie a primeira mensagem para iniciar esta conversa
                          privada.
                        </span>
                      </div>
                    )}
                    {displayedMessages.map((item, index) => (
                      <Fragment key={item.id}>
                        {(index === 0 ||
                          chatDayKey(displayedMessages[index - 1].createdAt) !==
                            chatDayKey(item.createdAt)) && (
                          <div className="chat-day-separator">
                            <time dateTime={chatDayKey(item.createdAt)}>
                              {chatDayLabel(item.createdAt, presenceNow)}
                            </time>
                          </div>
                        )}
                        <MessageBubble
                          highlighted={
                            messageJump?.roomId === selectedRoom?.id &&
                            messageJump?.id === item.id
                          }
                          onReply={selectReply}
                          onJump={jumpToMessage}
                          locatingMessageId={locatingMessageId}
                          message={item}
                          showSeenReceipt={item.id === lastSeenMessageId}
                          now={presenceNow}
                          onReact={reactMessage}
                          own={item.senderUserId === module.currentUserId}
                          grouped={continuesChatGroup(
                            displayedMessages[index - 1],
                            item,
                          )}
                          birthday={userHasBirthdayToday(
                            module.users.find(
                              (user) => user.id === item.senderUserId,
                            ),
                          )}
                          currentUserId={module.currentUserId}
                          group={Boolean(selectedRoom?.isGroup)}
                          canCreate={canCreate}
                          canEdit={canEdit}
                          busy={busy}
                          onEdit={editMessage}
                          onDelete={deleteMessage}
                          onVote={votePoll}
                          onPin={togglePin}
                          onPreview={setMediaPreview}
                        />
                      </Fragment>
                    ))}
                    {selectedRoom && !messageWindow.focused && (
                      <ChatTypingIndicator
                        roomId={selectedRoom.id}
                        self={module.currentUserId}
                        members={selectedRoom.memberUserIds}
                        users={module.users}
                        lastMessage={displayedMessages.at(-1)}
                        now={presenceNow}
                      />
                    )}
                    <div aria-hidden="true" />
                  </div>
                </div>
              </div>
              {!canCreate && (
                <p className="module-access-note" role="status">
                  <LockKeyhole size={14} />
                  Seu perfil permite consultar as conversas. O envio de
                  mensagens está bloqueado.
                </p>
              )}
              {pastedImages.length > 0 && (
                <section
                  className="internal-chat-pasted-images"
                  aria-label="Imagens para enviar"
                >
                  <header>
                    <strong>
                      {pastedImages.length} imagem(ns) para enviar
                    </strong>
                    <span>Clique em Enviar mensagem para confirmar.</span>
                  </header>
                  <div>
                    {pastedImages.map((image) => (
                      <PastedImagePreview
                        key={image.id}
                        image={image}
                        disabled={busy}
                        onRemove={() =>
                          setImageDrafts((current) => ({
                            ...current,
                            [effectiveSelectedKey]: (
                              current[effectiveSelectedKey] ?? []
                            ).filter((entry) => entry.id !== image.id),
                          }))
                        }
                      />
                    ))}
                  </div>
                </section>
              )}
              {replyToMessageId && replyMessage && (
                <section
                  className="internal-chat-reply-draft"
                  aria-label="Mensagem selecionada para responder"
                >
                  <Reply size={16} />
                  <div>
                    <strong>Respondendo a {replyMessage.senderName}</strong>
                    <span>{chatReplyPreview(replyMessage)}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Cancelar resposta"
                    onClick={() =>
                      clearReply(effectiveSelectedKey, replyToMessageId)
                    }
                  >
                    <X size={16} />
                  </button>
                </section>
              )}
              {(voice.state !== "idle" || voice.error) && (
                <div className="internal-chat-voice-panel" role="status">
                  {voice.error && <p role="alert">{voice.error}</p>}
                  {voice.state === "requesting" && (
                    <span>Aguardando acesso ao microfone…</span>
                  )}
                  {voice.state === "recording" && (
                    <>
                      <span className="voice-recording">
                        <Mic size={16} />
                        Gravando áudio…
                      </span>
                      <button type="button" onClick={voice.stop}>
                        <Square size={15} />
                        Concluir gravação
                      </button>
                    </>
                  )}
                  {voice.state === "processing" && (
                    <span>Preparando áudio…</span>
                  )}
                  {voice.draft && (
                    <>
                      <audio
                        controls
                        preload="metadata"
                        src={voice.draft.url}
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          const draft = voice.draft;
                          if (draft)
                            void upload([draft.file]).then((sent) => {
                              if (sent) voice.cancel();
                            });
                        }}
                      >
                        <Send size={16} />
                        Enviar áudio
                      </button>
                    </>
                  )}
                  <button type="button" disabled={busy} onClick={voice.cancel}>
                    <X size={15} />
                    Cancelar áudio
                  </button>
                </div>
              )}
              <form className="internal-chat-composer" onSubmit={sendMessage}>
                <input
                  ref={fileInput}
                  hidden
                  type="file"
                  multiple
                  onChange={(event) => void upload(event.target.files)}
                />
                <button
                  type="button"
                  className="internal-chat-tool"
                  onClick={() => fileInput.current?.click()}
                  disabled={busy || !canCreate}
                  aria-label="Anexar arquivo"
                >
                  <Paperclip size={19} />
                </button>
                <div className="internal-chat-sticker-wrap">
                  <button
                    type="button"
                    className="internal-chat-tool"
                    onClick={() => setStickersOpen((value) => !value)}
                    disabled={busy || !canCreate}
                    aria-label="Enviar figurinha"
                    title="Emojis e figurinhas"
                  >
                    <SmilePlus size={19} />
                  </button>
                  {stickersOpen && (
                    <div className="internal-chat-stickers">
                      {stickers.map((sticker) => (
                        <button
                          type="button"
                          key={sticker}
                          aria-label={`Enviar emoji ${sticker}`}
                          disabled={busy || !canCreate}
                          onClick={() => void sendSticker(sticker)}
                        >
                          {sticker}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <input
                  ref={gifInput}
                  hidden
                  type="file"
                  accept="image/gif"
                  onChange={(event) => void upload(event.target.files)}
                />
                <button
                  type="button"
                  className="internal-chat-tool gif"
                  disabled={busy || !canCreate}
                  onClick={() => gifInput.current?.click()}
                  aria-label="Enviar GIF"
                  title="Enviar GIF"
                >
                  GIF
                </button>
                <button
                  type="button"
                  className="internal-chat-tool voice"
                  disabled={busy || !canCreate || voice.state !== "idle"}
                  onClick={() => void voice.start()}
                  aria-label="Gravar áudio"
                  title="Gravar áudio"
                >
                  <Mic size={19} />
                </button>
                {selectedRoom?.isGroup && (
                  <button
                    type="button"
                    className="internal-chat-tool poll"
                    onClick={() => setPollOpen(true)}
                    disabled={busy || !canCreate}
                    aria-label="Criar enquete"
                    title="Criar enquete"
                  >
                    <BarChart3 size={19} />
                  </button>
                )}
                <InternalChatDraftComposer
                  participants={module.users.filter((person) =>
                    selectedRoom
                      ? selectedRoom.memberUserIds.includes(person.id)
                      : person.id === selectedConversation.user?.id ||
                        person.id === module.currentUserId,
                  )}
                  drafts={drafts}
                  conversationKey={effectiveSelectedKey}
                  inputRef={composerInput}
                  busy={busy || sending}
                  canCreate={canCreate}
                  recording={
                    voice.state === "recording" || voice.state === "requesting"
                  }
                  hasAttachments={pastedImages.length > 0}
                  onPaste={pasteImages}
                  onTyping={publishTyping}
                />
              </form>
            </>
          )}
        </main>
      </section>
      {appearanceOpen && (
        <ChatAppearanceModal
          appearance={appearance}
          userId={module.currentUserId}
          onSave={setAppearance}
          onClose={() => setAppearanceOpen(false)}
        />
      )}
      {managingMembers &&
        selectedRoom?.isGroup &&
        selectedRoom.canManage &&
        canEdit && (
          <ManageGroupMembersModal
            module={module}
            room={selectedRoom}
            busy={busy}
            onClose={() => setManagingMembers(false)}
            onAdd={async (ids) => {
              if (
                await operate(
                  {
                    action: "addInternalChatMembers",
                    roomId: selectedRoom.id,
                    memberUserIds: ids,
                  },
                  "Participantes adicionados.",
                )
              )
                setManagingMembers(false);
            }}
          />
        )}
      {creatingGroup && canCreateGroup && (
        <CreateGroupModal
          module={module}
          busy={busy}
          onClose={() => setCreatingGroup(false)}
          onCreate={async (payload) => {
            const result = await operate(
              { action: "createInternalChatRoom", isGroup: true, ...payload },
              "Grupo criado com sucesso.",
            );
            if (result) {
              setCreatingGroup(false);
              if (result.id) {
                setGroupsOnly(false);
                setArchivedView(false);
                setSelectedKey(result.id);
              }
            }
          }}
        />
      )}
      {pollOpen && selectedRoom?.isGroup && (
        <CreatePollModal
          busy={busy}
          onClose={() => setPollOpen(false)}
          onCreate={createPoll}
        />
      )}
      {mediaPreview && (
        <ChatMediaViewer
          media={mediaPreview}
          onClose={() => setMediaPreview(null)}
        />
      )}
    </div>
  );
}

function PastedImagePreview({
  image,
  disabled,
  onRemove,
}: {
  image: ImageDraft;
  disabled: boolean;
  onRemove: () => void;
}) {
  const preview = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(image.file);
    if (preview.current) preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [image.file]);
  return (
    <article>
      <img ref={preview} alt={image.file.name} />
      <span>{image.file.name}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={onRemove}
        aria-label={`Remover imagem ${image.file.name}`}
      >
        <X size={14} />
      </button>
    </article>
  );
}

function buildConversations(
  module: InternalChatModuleData,
  archived: boolean,
): Conversation[] {
  const others = module.users.filter(
    (user) => user.id !== module.currentUserId,
  );
  const directRooms = module.rooms.filter((room) => !room.isGroup);
  const groups: Conversation[] = module.rooms
    .filter((room) => room.isGroup && room.isArchived === archived)
    .map((room) => ({
      key: room.id,
      name: room.name,
      photoDataUrl: room.photoDataUrl,
      isGroup: true,
      room,
    }));
  const directs: Conversation[] = others.flatMap((user) => {
    const room = directRooms.find((item) =>
      item.memberUserIds.includes(user.id),
    );
    if (archived && !room?.isArchived) return [];
    if (!archived && room?.isArchived) return [];
    return [
      {
        key: room?.id ?? `user:${user.id}`,
        name: user.name,
        photoDataUrl: user.photoDataUrl,
        isGroup: false,
        room,
        user,
      },
    ];
  });
  return [...groups, ...directs].sort((a, b) => {
    if (a.room && b.room)
      return (
        new Date(b.room.lastMessageAt).getTime() -
        new Date(a.room.lastMessageAt).getTime()
      );
    if (a.room) return -1;
    if (b.room) return 1;
    return a.name.localeCompare(b.name, "pt-BR");
  });
}

function presenceTitle(user: InternalChatUser, online: boolean) {
  return online
    ? "Conectado ao sistema"
    : user.lastSeenAt
      ? `Último acesso: ${new Date(user.lastSeenAt).toLocaleString("pt-BR")}`
      : "Desconectado do sistema";
}

// Ponto de presença sobre o avatar, na lista de conversas.
function PresenceDot({ user, now }: { user: InternalChatUser; now: number }) {
  const online = userIsOnline(user, now);
  return (
    <i
      className={`internal-chat-presence-dot ${online ? "online" : "offline"}`}
      title={presenceTitle(user, online)}
      role="img"
      aria-label={online ? "Online" : "Offline"}
    />
  );
}

function ChatEmptyIllustration() {
  return (
    <svg
      className="internal-chat-empty-illustration"
      viewBox="0 0 132 100"
      width="132"
      height="100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M92 8c18 0 32 12 32 28 0 8-3.6 15-9.4 20.2L118 70l-17-6.3a37 37 0 0 1-9 1.1c-18 0-32-12-32-28S74 8 92 8Z"
        opacity="0.5"
      />
      <path d="M40 30c18 0 33 12.5 33 28.5S58 87 40 87a38 38 0 0 1-9.6-1.2L12 93l5.4-17.6C11.5 70.2 8 64.7 8 58.5 8 42.5 22 30 40 30Z" />
      <circle cx="28" cy="58.5" r="3.2" fill="currentColor" stroke="none" />
      <circle cx="40" cy="58.5" r="3.2" fill="currentColor" stroke="none" />
      <circle cx="52" cy="58.5" r="3.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PresenceBadge({ user, now }: { user: InternalChatUser; now: number }) {
  const online = userIsOnline(user, now);
  return (
    <small
      className={`chat-presence ${online ? "online" : "offline"}`}
      title={presenceTitle(user, online)}
    >
      <i aria-hidden="true" />
      {online ? "Online" : "Offline"}
    </small>
  );
}
function SupervisorBadge() {
  return (
    <small className="chat-supervisor-badge">
      <BadgeCheck size={11} />
      Coordenador
    </small>
  );
}

function BirthdayGift({ name }: { name: string }) {
  return (
    <span
      className="internal-chat-birthday-gift"
      title={`Hoje é aniversário de ${name}`}
      aria-label={`Aniversário de ${name}`}
    >
      <Gift size={12} aria-hidden="true" />
    </span>
  );
}

const MessageBubble = memo(function MessageBubble({
  highlighted,
  message,
  onReply,
  onJump,
  locatingMessageId,
  showSeenReceipt,
  now,
  onReact,
  own,
  grouped,
  birthday,
  currentUserId,
  group,
  canCreate,
  canEdit,
  busy,
  onEdit,
  onDelete,
  onVote,
  onPin,
  onPreview,
}: {
  highlighted: boolean;
  message: InternalChatMessage;
  onReply: (message: InternalChatMessage) => void;
  onJump: (id: string) => Promise<void>;
  locatingMessageId: string;
  showSeenReceipt: boolean;
  now: number;
  onReact: (
    message: InternalChatMessage,
    emoji: string,
    reacted: boolean,
  ) => Promise<boolean>;
  own: boolean;
  grouped: boolean;
  birthday: boolean;
  currentUserId: string;
  group: boolean;
  canCreate: boolean;
  canEdit: boolean;
  busy: boolean;
  onEdit: (message: InternalChatMessage, body: string) => Promise<boolean>;
  onDelete: (message: InternalChatMessage) => Promise<void>;
  onVote: (messageId: string, optionIndex: number) => void;
  onPin: (message: InternalChatMessage) => void;
  onPreview: (preview: { url: string; name: string; video: boolean }) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(message.body);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const reactionControl = useRef<HTMLSpanElement>(null);
  // No toque não existe "passar o mouse": tocar na mensagem mostra as ações.
  const [toolsOpen, setToolsOpen] = useState(false);
  const messageElement = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!toolsOpen) return;
    const close = (event: PointerEvent) => {
      if (!messageElement.current?.contains(event.target as Node))
        setToolsOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [toolsOpen]);
  useEffect(() => {
    if (!reactionsOpen) return;
    const close = (event: PointerEvent) => {
      if (!reactionControl.current?.contains(event.target as Node))
        setReactionsOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [reactionsOpen]);
  const seenLabel = chatSeenLabel(
    message.seenAt,
    now,
    message.seenByCount,
    message.recipientCount,
  );
  const react = async (emoji: string) => {
    if (own || !canCreate || busy || message.deletedAt) return;
    const reacted =
      message.reactions?.some(
        (entry) =>
          entry.emoji === emoji && entry.userIds.includes(currentUserId),
      ) ?? false;
    if (await onReact(message, emoji, !reacted)) setReactionsOpen(false);
  };
  const fileUrl = `/api/internal-chat-files/${message.id}`;
  return (
    <article
      data-chat-message-id={message.id}
      aria-label={`Mensagem de ${message.senderName}`}
      className={`internal-chat-message ${own ? "own" : ""}${grouped ? " grouped" : ""}${toolsOpen || reactionsOpen ? " tools-open" : ""}${highlighted ? " chat-message-jump-highlight" : ""}`}
      ref={messageElement}
      onPointerUp={(event) => {
        if (event.pointerType === "touch") setToolsOpen(true);
      }}
    >
      {!own &&
        (grouped || message.type === "audio" ? (
          <span className="internal-chat-avatar-space" aria-hidden="true" />
        ) : (
          <Avatar
            name={message.senderName}
            photo={message.senderPhotoDataUrl}
            coordinator={message.senderIsCoordinator}
          />
        ))}
      <div className="internal-chat-bubble-wrap">
        {!own && !grouped && (
          <strong>
            {birthday && <BirthdayGift name={message.senderName} />}
            {message.senderName}
          </strong>
        )}
        <div className="internal-chat-bubble-row">
          <div
            className={`internal-chat-bubble ${editing ? "editing" : message.deletedAt ? "text" : message.type}`}
          >
            {!message.deletedAt && message.replyTo && (
              <button
                type="button"
                className="internal-chat-quoted-message"
                aria-label={`Ver mensagem original de ${message.replyTo.senderName}`}
                disabled={locatingMessageId === message.replyTo.id}
                aria-busy={locatingMessageId === message.replyTo.id}
                onClick={() => void onJump(message.replyTo!.id)}
              >
                <strong>{message.replyTo.senderName}</strong>
                <span>{chatReplyPreview(message.replyTo)}</span>
              </button>
            )}
            {message.deletedAt ? (
              <p className="internal-chat-deleted-message">Mensagem excluída</p>
            ) : editing ? (
              <form
                className="internal-chat-message-editor"
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (
                    editBody.trim() &&
                    (await onEdit(message, editBody.trim()))
                  )
                    setEditing(false);
                }}
              >
                <textarea
                  aria-label="Editar mensagem"
                  autoFocus
                  rows={3}
                  value={editBody}
                  onChange={(event) => setEditBody(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      setEditing(false);
                    }
                  }}
                />
                <div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditing(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" disabled={busy || !editBody.trim()}>
                    Salvar
                  </button>
                </div>
              </form>
            ) : (
              message.type === "text" && (
                <p>
                  <MessageText
                    text={message.body}
                    mentions={message.mentions}
                    currentUserId={currentUserId}
                  />
                </p>
              )
            )}
            {!message.deletedAt && message.type === "sticker" && (
              <span className="internal-chat-sticker-message">
                {message.body}
              </span>
            )}
            {!message.deletedAt && message.type === "image" && (
              <button
                type="button"
                className="internal-chat-media-message"
                data-file-preview-owned
                onClick={() =>
                  onPreview({
                    url: fileUrl,
                    name: message.fileName || "Imagem enviada",
                    video: false,
                  })
                }
              >
                {/* Thumbnail in the history (bubble is at most 360px, 768 keeps it sharp on 2x screens); the preview opens the original. */}
                <img
                  src={`${fileUrl}?w=768&t=3`}
                  alt={message.fileName || "Imagem enviada"}
                  loading="lazy"
                  decoding="async"
                />
              </button>
            )}
            {!message.deletedAt && message.type === "video" && (
              <button
                type="button"
                className="internal-chat-media-message"
                onClick={() =>
                  onPreview({
                    url: fileUrl,
                    name: message.fileName || "Vídeo enviado",
                    video: true,
                  })
                }
              >
                <video muted preload="metadata">
                  <source src={fileUrl} type={message.contentType} />
                  Seu navegador não suporta vídeo.
                </video>
              </button>
            )}
            {!message.deletedAt && message.type === "audio" && (
              <div className="internal-chat-audio-row">
                <Avatar
                  name={message.senderName}
                  photo={message.senderPhotoDataUrl}
                  coordinator={message.senderIsCoordinator}
                />
                <audio
                  className="internal-chat-audio"
                  controls
                  preload="metadata"
                  src={fileUrl}
                />
              </div>
            )}
            {!message.deletedAt && message.type === "file" && (
              <a
                className="internal-chat-file"
                href={fileUrl}
                download={message.fileName}
              >
                <FileText size={24} />
                <span>
                  <b>{message.fileName}</b>
                  <small>{message.contentType || "Arquivo"}</small>
                </span>
                <Download size={18} />
              </a>
            )}
            {!message.deletedAt && message.type === "poll" && (
              <PollMessage
                message={message}
                currentUserId={currentUserId}
                busy={busy || !canCreate}
                onVote={onVote}
              />
            )}

            <span className="internal-chat-message-meta">
              {message.isPinned && !message.deletedAt && (
                <i
                  className="internal-chat-pinned-mark"
                  role="img"
                  aria-label="Mensagem fixada"
                  title="Mensagem fixada"
                >
                  <Pin size={12} />
                </i>
              )}
              {message.editedAt && !message.deletedAt && (
                <small
                  title={new Date(message.editedAt).toLocaleString("pt-BR")}
                >
                  editada
                </small>
              )}
              <time>{messageTime.format(new Date(message.createdAt))}</time>
              {message.pending && <small role="status">Enviando…</small>}
              {own && !message.pending && (
                <i
                  className={`internal-chat-receipt ${message.receiptState || "sent"}`}
                  title={
                    seenLabel ||
                    (message.receiptState === "seen"
                      ? "Visto"
                      : message.receiptState === "delivered"
                        ? "Recebido"
                        : "Enviado")
                  }
                >
                  {message.receiptState === "seen" ||
                  message.receiptState === "delivered" ? (
                    <CheckCheck size={15} />
                  ) : (
                    <Check size={14} />
                  )}
                </i>
              )}
            </span>
          </div>
          {!editing &&
            !message.pending &&
            !message.deletedAt &&
            (canCreate || (group && canEdit)) && (
              <div
                className="internal-chat-message-tools"
                role="group"
                aria-label="Ações da mensagem"
              >
                {!own && canCreate && (
                  <span
                    ref={reactionControl}
                    className="internal-chat-reaction-control"
                  >
                    <button
                      type="button"
                      className="internal-chat-react-button"
                      aria-label="Reagir à mensagem"
                      aria-expanded={reactionsOpen}
                      disabled={busy}
                      onClick={() => setReactionsOpen((value) => !value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.stopPropagation();
                          setReactionsOpen(false);
                        }
                      }}
                    >
                      <SmilePlus size={15} />
                    </button>
                    {reactionsOpen && (
                      <span
                        className="internal-chat-reaction-picker"
                        role="group"
                        aria-label="Reações disponíveis"
                      >
                        {CHAT_REACTIONS.map((emoji) => (
                          <button
                            type="button"
                            key={emoji}
                            disabled={busy}
                            aria-label={`Reagir com ${emoji}`}
                            onClick={() => void react(emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </span>
                    )}
                  </span>
                )}
                {canCreate && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onReply(message)}
                    aria-label="Responder mensagem"
                    title="Responder mensagem"
                  >
                    <Reply size={15} />
                  </button>
                )}
                {group && canEdit && (
                  <button
                    type="button"
                    className={message.isPinned ? "active" : ""}
                    disabled={busy}
                    onClick={() => onPin(message)}
                    aria-label={
                      message.isPinned ? "Desafixar mensagem" : "Fixar mensagem"
                    }
                    title={
                      message.isPinned ? "Desafixar mensagem" : "Fixar mensagem"
                    }
                  >
                    {message.isPinned ? (
                      <PinOff size={15} />
                    ) : (
                      <Pin size={15} />
                    )}
                  </button>
                )}
                {own && canCreate && (
                  <span className="internal-chat-message-actions">
                    {message.type === "text" && (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label="Editar mensagem"
                        title="Editar mensagem"
                        onClick={() => {
                          setEditBody(message.body);
                          setEditing(true);
                        }}
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      aria-label="Excluir mensagem"
                      title="Excluir mensagem para todos"
                      onClick={() => void onDelete(message)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </span>
                )}
              </div>
            )}
        </div>
        {!message.deletedAt && Boolean(message.reactions?.length) && (
          <div
            className="internal-chat-message-reactions"
            aria-label="Reações da mensagem"
          >
            {message.reactions!.map((reaction) =>
              own ? (
                <span
                  key={reaction.emoji}
                  className="internal-chat-reaction-summary"
                  title={reaction.userNames.join(", ")}
                >
                  <span>{reaction.emoji}</span>
                  <small>{reaction.count}</small>
                </span>
              ) : (
                <button
                  type="button"
                  key={reaction.emoji}
                  disabled={busy || !canCreate}
                  aria-label={`${reaction.emoji} · ${reaction.count} reação(ões): ${reaction.userNames.join(", ")}`}
                  aria-pressed={reaction.userIds.includes(currentUserId)}
                  title={reaction.userNames.join(", ")}
                  onClick={() => void react(reaction.emoji)}
                >
                  <span>{reaction.emoji}</span>
                  <small>{reaction.count}</small>
                </button>
              ),
            )}
          </div>
        )}
        {own && showSeenReceipt && seenLabel && !message.deletedAt && (
          <span
            className="internal-chat-seen-at"
            title={new Date(message.seenAt!).toLocaleString("pt-BR", {
              timeZone: "America/Sao_Paulo",
            })}
          >
            <CheckCheck size={14} />
            {seenLabel}
          </span>
        )}
      </div>
    </article>
  );
});

function PollMessage({
  message,
  currentUserId,
  busy,
  onVote,
}: {
  message: InternalChatMessage;
  currentUserId: string;
  busy: boolean;
  onVote: (messageId: string, optionIndex: number) => void;
}) {
  const poll = parsePoll(message.body);
  if (!poll) return <p>Não foi possível exibir esta enquete.</p>;
  const total = poll.options.reduce(
    (sum, option) => sum + option.voterUserIds.length,
    0,
  );
  const selected = poll.options.findIndex((option) =>
    option.voterUserIds.includes(currentUserId),
  );
  return (
    <div className="internal-chat-poll">
      <span className="internal-chat-poll-label">
        <BarChart3 size={14} /> ENQUETE
      </span>
      <h3>{poll.question}</h3>
      <div>
        {poll.options.map((option, index) => {
          const votes = option.voterUserIds.length;
          const width = total ? (votes / total) * 100 : 0;
          return (
            <button
              type="button"
              key={`${option.text}-${index}`}
              className={selected === index ? "selected" : ""}
              disabled={busy}
              onClick={() => onVote(message.id, index)}
            >
              <i style={{ width: `${width}%` }} />
              <span>{option.text}</span>
              <b>
                {votes} · {Math.round(width)}%
              </b>
            </button>
          );
        })}
      </div>
      <small>
        {total} voto(s) ·{" "}
        {selected >= 0 ? "seu voto está registrado" : "selecione uma opção"}
      </small>
    </div>
  );
}

function ManageGroupMembersModal({
  module,
  room,
  busy,
  onClose,
  onAdd,
}: {
  module: InternalChatModuleData;
  room: InternalChatRoom;
  busy: boolean;
  onClose: () => void;
  onAdd: (ids: string[]) => Promise<void>;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const options = module.users
    .filter((user) => !room.memberUserIds.includes(user.id))
    .map((user) => ({
      id: user.id,
      label: `${user.name} · ${user.departmentName}`,
    }));
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="modal internal-chat-modal internal-chat-members-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Adicionar participantes"
      >
        <header className="modal-head">
          <div>
            <h2>Adicionar participantes</h2>
            <p>
              Busque e selecione os colaboradores que vão participar do grupo.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </header>
        <form
          className="internal-chat-members-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (ids.length) void onAdd(ids);
          }}
        >
          <CheckboxMultiSelect
            inline
            label="Colaboradores"
            name="memberUserIds"
            options={options}
            defaultValue={ids}
            onSelectionChange={setIds}
            disabled={busy}
          />
          <footer className="form-actions">
            <span role="status">
              {ids.length} participante(s) selecionado(s)
            </span>
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button className="primary-button" disabled={busy || !ids.length}>
              {busy ? "Adicionando..." : "Adicionar participantes"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function CreatePollModal({
  busy,
  onClose,
  onCreate,
}: {
  busy: boolean;
  onClose: () => void;
  onCreate: (question: string, options: string[]) => void;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreate(
      question.trim(),
      options.map((entry) => entry.trim()).filter(Boolean),
    );
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        className="modal internal-chat-modal internal-chat-poll-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Nova enquete"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">CHAT INTERNO · GRUPO</span>
            <h2>Nova enquete</h2>
            <p>Crie uma pergunta e acompanhe os votos em tempo real.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit}>
          <label>
            Pergunta *
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              required
              minLength={3}
              maxLength={240}
              placeholder="O que você deseja perguntar ao grupo?"
            />
          </label>
          <div className="internal-chat-poll-options">
            <strong>Opções de resposta</strong>
            {options.map((option, index) => (
              <label key={index}>
                <span>{index + 1}</span>
                <input
                  value={option}
                  onChange={(event) =>
                    setOptions((current) =>
                      current.map((entry, currentIndex) =>
                        currentIndex === index ? event.target.value : entry,
                      ),
                    )
                  }
                  required={index < 2}
                  maxLength={120}
                  placeholder={`Opção ${index + 1}`}
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((current) =>
                        current.filter(
                          (_, currentIndex) => currentIndex !== index,
                        ),
                      )
                    }
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
            ))}
          </div>
          {options.length < 8 && (
            <button
              type="button"
              className="internal-chat-add-option"
              onClick={() => setOptions((current) => [...current, ""])}
            >
              <Plus size={15} /> Adicionar opção
            </button>
          )}
          <div className="form-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={
                busy ||
                question.trim().length < 3 ||
                options.filter((entry) => entry.trim()).length < 2
              }
              type="submit"
            >
              <BarChart3 size={16} /> {busy ? "Enviando..." : "Enviar enquete"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const normalizeMemberSearch = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();

function CreateGroupModal({
  module,
  busy,
  onClose,
  onCreate,
}: {
  module: InternalChatModuleData;
  busy: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    photoDataUrl: string;
    memberUserIds: string[];
  }) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const available = module.users.filter(
    (user) => user.id !== module.currentUserId,
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onCreate({
      name: String(form.get("name") ?? ""),
      photoDataUrl,
      memberUserIds: selected,
    });
  };
  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <div
        className="modal internal-chat-modal internal-chat-members-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Novo grupo"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">CHAT INTERNO</span>
            <h2>Novo grupo privado</h2>
            <p>Adicione uma foto e escolha os participantes do grupo.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <form className="internal-chat-members-form" onSubmit={submit}>
          <div className="internal-chat-group-identity">
            <button type="button" onClick={() => photoInput.current?.click()}>
              <Avatar name="Novo grupo" photo={photoDataUrl} group />
              <span>
                <Camera size={14} />{" "}
                {photoDataUrl ? "Trocar foto" : "Adicionar foto"}
              </span>
            </button>
            <input
              ref={photoInput}
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={async (event) =>
                setPhotoDataUrl(
                  (await readImage(event.target.files?.[0])) ?? "",
                )
              }
            />
            <label className="internal-chat-group-name">
              Nome do grupo *
              <input
                name="name"
                required
                minLength={2}
                maxLength={120}
                placeholder="Ex.: Equipe de suporte"
              />
            </label>
          </div>
          <div className="internal-chat-member-title">
            <strong>Colaboradores</strong>
            <span>{selected.length} selecionado(s)</span>
          </div>
          <label className="internal-chat-members-search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Buscar colaboradores do novo grupo"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar colaborador, setor ou e-mail"
            />
          </label>
          <div className="internal-chat-member-list">
            {available
              .filter((user) =>
                normalizeMemberSearch(
                  `${user.name} ${user.departmentName} ${user.email}`,
                ).includes(normalizeMemberSearch(query)),
              )
              .map((user) => (
                <button
                  type="button"
                  aria-pressed={selected.includes(user.id)}
                  className={selected.includes(user.id) ? "selected" : ""}
                  onClick={() => toggle(user.id)}
                  key={user.id}
                >
                  <Avatar
                    name={user.name}
                    photo={user.photoDataUrl}
                    coordinator={user.isCoordinator}
                  />
                  <span>
                    <strong>{user.name}</strong>
                    <small>
                      {user.jobTitle || user.departmentName || user.email}
                    </small>
                  </span>
                  <i>{selected.includes(user.id) ? "✓" : "+"}</i>
                </button>
              ))}
          </div>
          {available.length === 0 && (
            <div className="internal-chat-no-members">
              Cadastre outro colaborador ativo para criar um grupo.
            </div>
          )}
          <div className="form-actions">
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={busy || selected.length === 0}
              type="submit"
            >
              <UsersRound size={16} /> {busy ? "Criando..." : "Criar grupo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function UnreadBadge({ count }: { count: number }) {
  return count > 0 ? (
    <b
      className="internal-chat-unread-badge"
      aria-label={`${count} mensagens não lidas`}
    >
      {count}
    </b>
  ) : null;
}

function Avatar({
  name,
  photo,
  group = false,
  coordinator = false,
}: {
  name: string;
  photo?: string;
  group?: boolean;
  coordinator?: boolean;
}) {
  return (
    <span
      className={`internal-chat-avatar ${group ? "group" : ""} ${photo ? "has-photo" : ""}`}
      aria-label={photo ? `Foto de ${name}` : undefined}
      style={photo ? { backgroundImage: `url("${photo}")` } : undefined}
    >
      {!photo && (group ? <UsersRound size={18} /> : initials(name))}
      {coordinator && !group && (
        <i className="coordinator-mark" title="Supervisor / coordenador">
          <BadgeCheck size={12} />
        </i>
      )}
    </span>
  );
}

async function readImage(file?: File) {
  if (
    !file ||
    !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)
  )
    return null;
  try {
    return await workspaceFileUrl(file, { module: "profile" });
  } catch {
    return null;
  }
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}
// Keep history rows stable when presence or room controls update during typing.
function useLatestChatCallback<Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
) {
  const latest = useRef(callback);
  useLayoutEffect(() => {
    latest.current = callback;
  });
  return useCallback((...args: Args) => latest.current(...args), []);
}
