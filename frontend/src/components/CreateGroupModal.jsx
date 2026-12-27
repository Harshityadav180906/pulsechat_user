import React, { useState, useRef } from 'react';
import { X, Camera, Users, Check, Loader2, Search } from 'lucide-react';
import { groupsAPI } from '../api/client';
import Avatar from './Avatar';

const CreateGroupModal = ({ contacts = [], onClose, onCreated, onToast }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const toggleMember = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast?.('Group icon must be an image file.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onToast?.('Group icon must be under 5 MB.', 'error');
      return;
    }
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onToast?.('Group name must be at least 2 characters.', 'error');
      return;
    }
    if (selectedIds.length === 0) {
      onToast?.('Select at least 1 member for the group.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('description', description.trim());
    formData.append('memberIds', JSON.stringify(selectedIds));
    if (avatarFile) formData.append('avatar', avatarFile);

    setSubmitting(true);
    try {
      const { data } = await groupsAPI.create(formData);
      onToast?.(`Group "${data.group.name}" created!`, 'success');
      onCreated?.(data.group);
      onClose();
    } catch (err) {
      onToast?.(err.response?.data?.message || 'Failed to create group.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredContacts = contacts.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return c.name.toLowerCase().includes(q) || c.username.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-theme-canvas/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[92dvh] rounded-t-2xl sm:rounded-2xl bg-theme-surface border border-theme-borderStrong shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-theme-header border-b border-theme-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-theme-primary/20 text-theme-accent flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-theme-text">New Group</h2>
              <p className="text-[11px] text-theme-muted">Visible only to group members</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-theme-muted hover:text-theme-text hover:bg-theme-hover/60 transition"
            aria-label="Close create group modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 space-y-4 overflow-y-auto custom-scroll flex-1">
            {/* Avatar + Group Name */}
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-16 h-16 rounded-full bg-theme-hover/70 border-2 border-dashed border-theme-secondary hover:border-theme-accent flex items-center justify-center overflow-hidden shrink-0 transition"
                aria-label="Upload group icon"
              >
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Group preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-6 h-6 text-theme-accent" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <div className="flex-1 min-w-0 space-y-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="Group name (required)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/60 focus:outline-none focus:ring-2 focus:ring-theme-primary/60 focus:border-theme-primary"
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={300}
                  placeholder="Description (optional)"
                  className="w-full px-3.5 py-2 rounded-xl bg-theme-input border border-theme-borderStrong text-base sm:text-sm text-theme-text placeholder:text-theme-muted/60 focus:outline-none focus:ring-2 focus:ring-theme-primary/60 focus:border-theme-primary"
                />
              </div>
            </div>

            {/* Selected member chips */}
            {selectedIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedIds.map((id) => {
                  const member = contacts.find((c) => c._id === id);
                  if (!member) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleMember(id)}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-theme-accent/15 border border-theme-accent/40 text-xs text-theme-accent hover:bg-theme-accent/25 transition"
                    >
                      <span className="truncate max-w-[120px]">{member.name}</span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Contact picker */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-theme-muted">
                  Add members ({selectedIds.length} selected)
                </span>
              </div>

              <div className="relative mb-2">
                <Search className="w-4 h-4 text-theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter mutual contacts..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-theme-input border border-theme-border text-base sm:text-xs text-theme-text placeholder:text-theme-muted/60 focus:outline-none focus:ring-2 focus:ring-theme-primary/50"
                />
              </div>

              <div className="max-h-56 overflow-y-auto custom-scroll rounded-xl border border-theme-border divide-y divide-theme-border/70 bg-theme-header/70">
                {filteredContacts.length === 0 ? (
                  <p className="py-6 px-4 text-center text-xs text-theme-muted">
                    {contacts.length === 0
                      ? 'Follow people mutually first to add them to a group.'
                      : 'No matching contacts.'}
                  </p>
                ) : (
                  filteredContacts.map((person) => {
                    const checked = selectedIds.includes(person._id);
                    return (
                      <button
                        key={person._id}
                        type="button"
                        onClick={() => toggleMember(person._id)}
                        className={`w-full px-3 py-2.5 flex items-center gap-3 text-left transition ${
                          checked ? 'bg-theme-primary/20' : 'hover:bg-theme-hover/35'
                        }`}
                      >
                        <Avatar user={person} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-theme-text truncate">
                            {person.name}
                          </p>
                          <p className="text-[11px] text-theme-muted truncate">@{person.username}</p>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center border transition shrink-0 ${
                            checked
                              ? 'bg-theme-primary border-theme-primary text-white'
                              : 'border-theme-secondary'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Submit bar */}
          <div className="px-4 py-3 pb-safe bg-theme-header border-t border-theme-border flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-theme-hover/60 hover:bg-theme-hover text-xs font-medium text-theme-text transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || name.trim().length < 2 || selectedIds.length === 0}
              className="px-5 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primaryHover text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-45"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Creating...' : 'Create Group'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateGroupModal;
