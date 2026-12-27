import React from 'react';
import { getMediaUrl } from '../api/client';
import { getAvatarColor, getInitials } from '../utils/format';

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-20 h-20 text-2xl',
  '2xl': 'w-28 h-28 text-3xl',
};

const Avatar = ({ user, size = 'md', online = false, ringClass = '', className = '' }) => {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const imgUrl = user?.avatar ? getMediaUrl(user.avatar) : '';
  const name = user?.name || user?.username || '?';
  const bg = getAvatarColor(user?._id || name);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${sizeCls} ${ringClass} rounded-full overflow-hidden flex items-center justify-center font-semibold text-white select-none`}
        style={imgUrl ? undefined : { backgroundColor: bg }}
      >
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </div>
      {online && (
        <span
          className="absolute bottom-0 right-0 block w-3 h-3 rounded-full bg-[#22c55e] border-2 border-theme-header"
          title="Online"
        />
      )}
    </div>
  );
};

export default Avatar;
