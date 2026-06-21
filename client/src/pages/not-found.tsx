export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
      <div className="text-center space-y-4">
        <h1 className="text-6xl font-bold text-primary">404</h1>
        <p className="text-xl text-muted-foreground">الصفحة غير موجودة</p>
        <a href="/" className="text-primary hover:underline text-sm">العودة للرئيسية</a>
      </div>
    </div>
  );
}
