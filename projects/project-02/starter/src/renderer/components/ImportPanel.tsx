import { useState } from 'react';

interface Props {
  onImport: (filePaths: string[]) => void | Promise<void>;
}

export function ImportPanel({ onImport }: Props) {
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChooseFiles = async () => {
    setError(null);

    try {
      const bridge = window.knowledgeBase;
      if (!bridge) {
        throw new Error('Import is only available in the Electron desktop app.');
      }

      const filePaths = await bridge.documents.openImportDialog();
      if (filePaths.length === 0) return;

      setIsImporting(true);
      await onImport(filePaths);
    } catch (err) {
      console.error('Failed to import documents:', err);
      setError(err instanceof Error ? err.message : 'Failed to import documents.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div style={{
      padding: '20px',
      background: '#16213e',
      borderRadius: '6px',
      border: '1px dashed #0f3460',
      textAlign: 'center',
      color: '#888',
    }}>
      <div style={{ fontSize: '14px', marginBottom: '8px' }}>Import Documents</div>
      <div style={{ fontSize: '12px' }}>
        Supported: .txt, .md files
      </div>

      <button
        type="button"
        onClick={() => void handleChooseFiles()}
        disabled={isImporting}
        style={{
          marginTop: '12px',
          padding: '7px 14px',
          background: isImporting ? '#33334f' : '#533483',
          color: '#fff',
          border: 'none',
          borderRadius: '4px',
          cursor: isImporting ? 'wait' : 'pointer',
          fontSize: '12px',
        }}
      >
        {isImporting ? 'Importing...' : 'Choose Files'}
      </button>

      {error && (
        <div style={{ marginTop: '10px', color: '#e57373', fontSize: '12px' }}>
          {error}
        </div>
      )}
    </div>
  );
}
