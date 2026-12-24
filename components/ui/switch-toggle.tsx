import { cn } from '@/lib/utils';
import React from 'react';

interface SwitchToggleProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

const SwitchToggle: React.FC<SwitchToggleProps> = ({
  checked,
  onCheckedChange,
  disabled = false,
  className,
}) => {
  return (
    <div className={cn('flex items-center space-x-4', className)}>
      <label
        htmlFor="search-mode-toggle"
        className={cn(
          'relative inline-flex items-center cursor-pointer rounded-full p-2 transition-all duration-200',
          'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input
          type="checkbox"
          id="search-mode-toggle"
          checked={checked}
          onChange={(e) => onCheckedChange(e.target.checked)}
          disabled={disabled}
          className="sr-only peer"
        />
        <div
          className={cn(
            'w-12 h-6 bg-gray-200 rounded-full transition-all duration-300 ease-in-out peer',
            'peer-checked:bg-blue-500 peer-checked:after:translate-x-full',
            'after:content-[""] after:absolute after:top-[10px] after:left-[12px]',
            'after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:duration-300 after:ease-in-out'
          )}
        />
        <span className={cn(
          'text-sm font-medium transition-all duration-200 select-none',
          checked ? 'text-blue-500' : 'text-gray-700 dark:text-gray-300',
          'ml-2'
        )}>
          Deep Search
        </span>
      </label>
    </div>
  );
};

export default SwitchToggle;