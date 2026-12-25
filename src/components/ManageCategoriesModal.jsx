import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Tag,
  Plus,
  Edit3,
  Trash2,
  Check,
  AlertTriangle,
} from 'lucide-react';

function ManageCategoriesModalBody({
  onClose,
  categories,
  menus,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onRefreshCategories,
  displayPrefs,
}) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [savingId, setSavingId] = useState(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [blockedDeleteId, setBlockedDeleteId] = useState(null);

  const editInputRef = useRef(null);
  const isLega = displayPrefs?.density === 'lega';

  useEffect(() => {
    if (typeof onRefreshCategories === 'function') {
      onRefreshCategories();
    }
  }, [onRefreshCategories]);

  useEffect(() => {
    if (editingId !== null && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const getMenuCount = (catName) =>
    menus.filter((m) => m.category === catName).length;

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed || adding) return;

    setAdding(true);
    const ok = await onAddCategory(trimmed);
    setAdding(false);
    if (ok) {
      setNewCategoryName('');
    }
  };

  const handleStartEdit = (cat) => {
    setConfirmDeleteId(null);
    setBlockedDeleteId(null);
    setEditingId(cat.id);
    setEditingName(cat.name);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const handleSaveEdit = async (cat) => {
    const trimmed = editingName.trim();
    if (!trimmed || savingId !== null) return;
    if (trimmed === cat.name) {
      handleCancelEdit();
      return;
    }

    setSavingId(cat.id);
    const ok = await onRenameCategory(cat, trimmed);
    setSavingId(null);
    if (ok) {
      setEditingId(null);
      setEditingName('');
    }
  };

  const handleClickDelete = (cat, count) => {
    setEditingId(null);
    if (count > 0) {
      setConfirmDeleteId(null);
      setBlockedDeleteId(cat.id);
      return;
    }
    setBlockedDeleteId(null);
    setConfirmDeleteId(cat.id);
  };

  const handleConfirmDelete = async (cat) => {
    if (deletingId !== null) return;
    setDeletingId(cat.id);
    const ok = await onDeleteCategory(cat);
    setDeletingId(null);
    if (ok) {
      setConfirmDeleteId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-800 flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0 bg-slate-50/70 dark:bg-zinc-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] flex items-center justify-center text-[var(--accent-text)]">
              <Tag size={17} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-zinc-100 leading-tight">
                Kelola Kategori
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Edit nama kategori otomatis memperbarui seluruh menu terkait
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Tambah Kategori Baru */}
        <form
          onSubmit={handleAdd}
          className="px-5 py-3.5 border-b border-slate-100 dark:border-zinc-800 flex items-center gap-2 flex-shrink-0"
        >
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="+ Tambah kategori baru..."
            className={`flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-[var(--accent)] outline-none ${
              isLega ? 'min-h-[46px]' : ''
            }`}
          />
          <button
            type="submit"
            disabled={!newCategoryName.trim() || adding}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 dark:disabled:text-zinc-600 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
              isLega ? 'min-h-[46px]' : ''
            }`}
          >
            <Plus size={15} />
            <span>{adding ? 'Menambah...' : 'Tambah'}</span>
          </button>
        </form>

        {/* Daftar Kategori */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2 custom-scrollbar">
          {categories.length === 0 ? (
            <div className="py-10 text-center text-slate-400 dark:text-zinc-500">
              <Tag size={28} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs font-bold text-slate-600 dark:text-zinc-300">
                Belum ada kategori tersimpan
              </p>
              <p className="text-[11px] mt-0.5">
                Tambahkan kategori baru melalui kolom di atas.
              </p>
            </div>
          ) : (
            categories.map((cat) => {
              const count = getMenuCount(cat.name);
              const isEditing = editingId === cat.id;
              const isConfirmingDelete = confirmDeleteId === cat.id;
              const isBlocked = blockedDeleteId === cat.id;
              const isBusy = savingId === cat.id || deletingId === cat.id;

              return (
                <div
                  key={cat.id ?? cat.name}
                  className={`p-3 rounded-2xl border transition-colors ${
                    isEditing
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35 dark:bg-zinc-800/80'
                      : isBlocked || isConfirmingDelete
                      ? 'border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20'
                      : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/40'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <input
                        ref={editInputRef}
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEdit(cat);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            handleCancelEdit();
                          }
                        }}
                        placeholder="Nama kategori baru"
                        className={`flex-1 px-3 py-2 rounded-xl border border-[var(--accent)] bg-white dark:bg-zinc-900 text-xs sm:text-sm font-bold text-slate-900 dark:text-zinc-100 outline-none ${
                          isLega ? 'min-h-[44px]' : ''
                        }`}
                      />
                      <div className="flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={handleCancelEdit}
                          className={`px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 cursor-pointer ${
                            isLega ? 'min-h-[44px]' : ''
                          }`}
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={!editingName.trim() || isBusy}
                          onClick={() => handleSaveEdit(cat)}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-xs font-bold cursor-pointer ${
                            isLega ? 'min-h-[44px]' : ''
                          }`}
                        >
                          <Check size={13} />
                          <span>{savingId === cat.id ? 'Menyimpan...' : 'Simpan'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                            {cat.name}
                          </span>
                          <span className="text-slate-300 dark:text-zinc-600">
                            •
                          </span>
                          <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                            {count} menu
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(cat)}
                          className={`p-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:border-[var(--accent)] hover:text-[var(--accent-text)] text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer ${
                            isLega ? 'min-h-[44px] min-w-[44px] flex items-center justify-center' : ''
                          }`}
                          title="Edit nama kategori"
                          aria-label={`Edit kategori ${cat.name}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClickDelete(cat, count)}
                          className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                            count > 0
                              ? 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 hover:text-amber-600 hover:border-amber-300'
                              : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white'
                          } ${
                            isLega ? 'min-h-[44px] min-w-[44px] flex items-center justify-center' : ''
                          }`}
                          title={
                            count > 0
                              ? 'Tidak bisa dihapus selama masih ada menu'
                              : 'Hapus kategori'
                          }
                          aria-label={`Hapus kategori ${cat.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Peringatan jika masih ada menu */}
                  {isBlocked && (
                    <div className="mt-2.5 pt-2.5 border-t border-amber-200 dark:border-amber-900/50 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <AlertTriangle
                          size={13}
                          className="flex-shrink-0 mt-0.5"
                        />
                        <span>
                          Pindahkan atau ubah kategori menu terlebih dahulu
                          ({count} menu masih memakai kategori ini).
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBlockedDeleteId(null)}
                        className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer flex-shrink-0"
                      >
                        Tutup
                      </button>
                    </div>
                  )}

                  {/* Konfirmasi Hapus (khusus 0 menu) */}
                  {isConfirmingDelete && (
                    <div className="mt-2.5 pt-2.5 border-t border-red-200 dark:border-red-900/50 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-red-600 dark:text-red-400">
                        Hapus kategori &ldquo;{cat.name}&rdquo;?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-[11px] font-bold text-slate-600 dark:text-zinc-300 cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleConfirmDelete(cat)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {deletingId === cat.id ? 'Menghapus...' : 'Ya, Hapus'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 flex items-center justify-between flex-shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Total {categories.length} kategori tersimpan
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-zinc-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-bold cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ManageCategoriesModal(props) {
  if (!props.isOpen) return null;
  return <ManageCategoriesModalBody {...props} />;
}
