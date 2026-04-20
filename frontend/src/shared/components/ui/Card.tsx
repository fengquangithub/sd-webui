import { type ReactNode, memo } from 'react';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export interface CardHeaderProps {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
}

export interface CardContentProps {
  children: ReactNode;
  className?: string;
}

export const Card = memo(({ children, className }: CardProps) => {
  return (
    <div className={`rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800 ${className || ''}`}>
      {children}
    </div>
  );
});

Card.displayName = 'Card';

export const CardHeader = memo(({ children, className, title, description }: CardHeaderProps) => {
  return (
    <div className={`border-b px-6 py-4 ${className || ''}`}>
      {(title || description) && (
        <>
          {title && <h3 className="text-lg font-semibold">{title}</h3>}
          {description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
        </>
      )}
      {children}
    </div>
  );
});

CardHeader.displayName = 'CardHeader';

export const CardContent = memo(({ children, className }: CardContentProps) => {
  return (
    <div className={`px-6 py-4 ${className || ''}`}>
      {children}
    </div>
  );
});

CardContent.displayName = 'CardContent';
