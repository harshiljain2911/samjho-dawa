import DoctorPage from "./pages/DoctorPage";
import PatientSlip from "./pages/PatientSlip";
import { navigate, usePath } from "./lib/router";

export default function App() {
  const path = usePath();
  const slip = /^\/p\/([A-Za-z0-9_-]+)\/?$/.exec(path);

  return (
    <div className="app">
      <header className="app-header">
        <a
          href="/"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("/");
          }}
        >
          Samjho Dawa
        </a>
        <span className="disclaimer"> — prototype, dummy data only, not for clinical use</span>
      </header>
      <main className="container">{slip ? <PatientSlip id={slip[1]} /> : <DoctorPage />}</main>
    </div>
  );
}
