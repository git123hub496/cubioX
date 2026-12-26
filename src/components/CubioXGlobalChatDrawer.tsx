import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  MessageSquare,
  Plus,
  Send,
  Users,
  X,
} from 'lucide-react';
import { AvatarConfig, ChatMessage, ChatRoom } from '../types';
import {
  createChatRoom,
  fetchDiscoverablePlayers,
  parseAvatarJsonSafe,
  sendChatMessage,
  subscribeChatMessages,
  subscribeChatRooms,
} from '../services/chatService';
import { markChatRoomRead, setActiveOpenChatRoomId } from '../services/chatNotificationService';
import { getMyCreatorId } from '../services/mapStorage';
import { AvatarRenderer } from './AvatarRenderer';
import { sounds } from '../services/sound';

interface CubioXGlobalChatDrawerProps {
  open: boolean;
  hasDock?: boolean;
  avatar: AvatarConfig;
  onClose: () => void;
  onOpenFullChat: (roomId?: string | null) => void;
}

export const CubioXGlobalChatDrawer: React.FC<CubioXGlobalChatDrawerProps> = ({
  open,
  hasDock = true,
  avatar,
  onClose,
  onOpenFullChat,
}) => {
  const myId = getMyCreatorId();
  const myName = (avatar.name || 'Player').trim() || 'Player';

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [players, setPlayers] = useState<
    Array<{ id: string; name: string; avatar?: AvatarConfig | null }>
  >([]);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setActiveOpenChatRoomId(null);
      return;
    }
    const unsub = subscribeChatRooms(myId, myName, (nextRooms) => {
      setRooms(nextRooms);
    });
    void fetchDiscoverablePlayers().then(setPlayers).catch(() => {});
    return () => {
      unsub();
      setActiveOpenChatRoomId(null);
    };
  }, [open, myId, myName]);

  useEffect(() => {
    if (!open || !selectedRoomId) {
      setMessages([]);
      setActiveOpenChatRoomId(null);
      return;
    }
    setActiveOpenChatRoomId(selectedRoomId);
    const unsub = subscribeChatMessages(selectedRoomId, (nextMsgs) => {
      setMessages(nextMsgs);
      const newest = nextMsgs[nextMsgs.length - 1];
      markChatRoomRead(selectedRoomId, newest?.createdAt);
    });
    return () => {
      unsub();
    };
  }, [open, selectedRoomId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedRoomId]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || null,
    [rooms, selectedRoomId]
  );

  if (!open) return null;

  const resolveAvatar = (name: string, json?: string): AvatarConfig => {
    const parsed = parseAvatarJsonSafe(json, name);
    if (parsed) return parsed;
    return {
      name: name || 'Player',
      color: '#FF6B00',
      eyeStyle: 'normal',
      hat: 'none',
      trail: 'none',
    };
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !draft.trim() || sending) return;
    const text = draft.trim();
    setSending(true);
    setError(null);
    sounds.playClick();
    try {
      setDraft('');
      await sendChatMessage(selectedRoom.id, {
        senderId: myId,
        senderName: myName,
        senderAvatarJson: JSON.stringify(avatar),
        text,
        type: 'text',
      });
    } catch (err) {
      setDraft(text);
      setError(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMember = newMemberName.trim();
    const members = targetMember ? [targetMember] : [];
    setError(null);
    try {
      const created = await createChatRoom({
        name: newRoomName.trim() || targetMember || 'CubioX Chat',
        isGroup: !targetMember || Boolean(newRoomName.trim()),
        memberNames: members,
        creatorId: myId,
        creatorName: myName,
      });
      setCreating(false);
      setNewRoomName('');
      setNewMemberName('');
      setSelectedRoomId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create chat room.');
    }
  };

  return (
    <div className={`fixed inset-0 ${hasDock ? 'bottom-14' : 'bottom-0'} z-[95] flex justify-end bg-black/40 backdrop-blur-[2px]`} onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full flex flex-col bg-[#F4F4F6] dark:bg-[#16161A] text-[#111113] dark:text-[#F4F4F6] border-l border-black/10 dark:border-white/10 shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="shrink-0 h-16 px-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {selectedRoom ? (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedRoomId('');
                }}
                className="w-10 h-10 rounded-xl bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Back to rooms"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#FF6B00]/15 text-[#FF6B00] flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display font-bold text-base truncate">
                {selectedRoom ? selectedRoom.name : 'Global Chat'}
              </div>
              <div className="text-[11px] text-[#5F5F69] dark:text-[#9A9AA3] truncate">
                {selectedRoom
                  ? `${selectedRoom.memberNames.length} member${selectedRoom.memberNames.length === 1 ? '' : 's'}`
                  : `${rooms.length} room${rooms.length === 1 ? '' : 's'} synced`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenFullChat(selectedRoomId || null);
                onClose();
              }}
              className="w-10 h-10 rounded-xl bg-black/5 dark:bg-white/8 hover:bg-[#FF6B00] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              title="Open full Chat"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-black/5 dark:bg-white/8 hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!selectedRoom ? (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="p-3 border-b border-black/8 dark:border-white/8 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setCreating((v) => !v);
                }}
                className="w-full min-h-[46px] rounded-2xl bg-[#FF6B00] hover:bg-[#FF7E24] text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{creating ? 'Cancel' : 'New Chat or Group'}</span>
              </button>
            </div>

            {creating && (
              <form
                onSubmit={handleCreate}
                className="p-3.5 border-b border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.03] space-y-2.5"
              >
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Group name (optional)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
                />
                <input
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="Player username to invite..."
                  list="cubiox-chat-players"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
                />
                <datalist id="cubiox-chat-players">
                  {players.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] font-display font-bold text-sm cursor-pointer"
                >
                  Create Room
                </button>
              </form>
            )}

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {rooms.length === 0 ? (
                <div className="py-16 text-center space-y-2 text-[#5F5F69] dark:text-[#9A9AA3]">
                  <Users className="w-9 h-9 mx-auto opacity-50" />
                  <p className="text-sm font-medium">No chats yet.</p>
                  <p className="text-xs">Start a new chat or group above.</p>
                </div>
              ) : (
                rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSelectedRoomId(room.id);
                    }}
                    className="w-full min-h-[64px] p-3 rounded-2xl bg-white dark:bg-[#202026] hover:border-[#FF6B00] border border-black/8 dark:border-white/8 text-left flex items-center gap-3 cursor-pointer transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FF6B00]/12 text-[#FF6B00] flex items-center justify-center shrink-0">
                      {room.isGroup ? (
                        <Users className="w-5 h-5" />
                      ) : (
                        <AvatarRenderer
                          avatar={resolveAvatar(
                            room.memberNames.find(
                              (n) => n.toLowerCase() !== myName.toLowerCase()
                            ) || room.name
                          )}
                          size={26}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-semibold text-sm truncate">
                        {room.name}
                      </div>
                      <div className="text-xs text-[#5F5F69] dark:text-[#9A9AA3] truncate">
                        {room.lastMessageText || 'No messages yet'}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[#5F5F69] dark:text-[#9A9AA3]">
                  Say hello to start the conversation.
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine =
                    msg.senderId === myId ||
                    msg.senderName.trim().toLowerCase() === myName.toLowerCase();
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <div className="w-7 h-7 rounded-lg bg-white dark:bg-[#24242B] flex items-center justify-center shrink-0">
                          <AvatarRenderer
                            avatar={resolveAvatar(msg.senderName, msg.senderAvatarJson)}
                            size={18}
                          />
                        </div>
                      )}
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                          isMine
                            ? 'bg-[#FF6B00] text-white'
                            : 'bg-white dark:bg-[#24242B] text-[#111113] dark:text-[#F4F4F6] border border-black/8 dark:border-white/8'
                        }`}
                      >
                        {!isMine && (
                          <div className="text-[10px] font-semibold opacity-70 mb-0.5">
                            {msg.senderName}
                          </div>
                        )}
                        <div className="break-words">{msg.text}</div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {error && (
              <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-semibold">
                {error}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="shrink-0 p-3 border-t border-black/10 dark:border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 min-h-[46px] px-4 rounded-2xl bg-white dark:bg-[#222228] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B00]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="w-12 h-12 rounded-2xl bg-[#FF6B00] hover:bg-[#FF7E24] disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
};
