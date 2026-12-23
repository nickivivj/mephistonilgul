import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ShopAudioProvider } from './contexts/ShopAudioContext';
import { BookReaderPage } from './pages/BookReaderPage';
import { ReaderErrorBoundary } from './components/reader/ReaderErrorBoundary';
import { HomePage } from './pages/HomePage';
import { AdminPage } from './pages/admin/AdminPage';

export function App() {
  return (
    <AuthProvider>
      <ShopAudioProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/book/:slug"
              element={
                <ReaderErrorBoundary>
                  <BookReaderPage />
                </ReaderErrorBoundary>
              }
            />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ShopAudioProvider>
    </AuthProvider>
  );
}

export default App;
