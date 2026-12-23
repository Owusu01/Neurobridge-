import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { portalOf, useAuth } from '@/lib/AuthContext';
import Shell from '@/components/Shell';
import { Empty, Spinner } from '@/components/ui/common';
import { ButtonLink } from '@/components/ui/button';
import PublicLayout from '@/pages/public/PublicLayout';
import Landing from '@/pages/public/Landing';
import SignUp from '@/pages/public/SignUp';
import { ConfirmEmail, ForgotPassword, LogIn, ResetPassword } from '@/pages/public/SignIn';
import { About, Credits } from '@/pages/public/About';
import { FacilityPage, Hospitals } from '@/pages/common/Hospitals';
import { Conversation, Messages } from '@/pages/common/Messages';
import Notifications from '@/pages/common/Notifications';
import SettingsPage from '@/pages/common/Settings';
import DonorHome from '@/pages/donor/DonorHome';
import { Catalogue, DonateForm, SupportRequest } from '@/pages/donor/Donate';
import { DonationPage, Donations } from '@/pages/donor/Donations';
import Patients from '@/pages/donor/Patients';
import RecipientHome from '@/pages/recipient/RecipientHome';
import RequestForm from '@/pages/recipient/RequestForm';
import { Available, RequestPage, Requests, Track } from '@/pages/recipient/Requests';
import Resources from '@/pages/recipient/Resources';
import Caregivers from '@/pages/recipient/Caregivers';
import { FacilityHome, FacilityProfile, FacilityRequestForm, Incoming, Inventory } from '@/pages/hospital/Hospital';
import AdminHome from '@/pages/admin/AdminHome';
import { Accounts, ActivityLog, CatalogueAdmin, Disputes, EquipmentReview, Matches, RequestReview } from '@/pages/admin/Admin';
import { Launch, Partners, Team, Transport } from '@/pages/admin/Operations';

function Layout() {
  return useAuth().user ? <Shell /> : <PublicLayout />;
}
function Only({ portals }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (portals && !portals.includes(portalOf(user))) return <Empty title="This page is not part of your account" action={<ButtonLink to="/">Go to my dashboard</ButtonLink>} />;
  return <Outlet />;
}
const HOME = { donor: DonorHome, recipient: RecipientHome, facility: FacilityHome, admin: AdminHome };
function Home() {
  const { user } = useAuth();
  const Page = user ? HOME[portalOf(user)] : Landing;
  return <Page />;
}
const RequestPicker = () => (portalOf(useAuth().user) === 'facility' ? <FacilityRequestForm /> : <RequestForm />);

export default function App() {
  const { ready, user } = useAuth();
  if (!ready) return <Spinner />;
  return (
    <Routes>
      <Route path="signup" element={user ? <Navigate to="/" replace /> : <SignUp />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<LogIn />} />
        <Route path="forgot" element={<ForgotPassword />} />
        <Route path="reset" element={<ResetPassword />} />
        <Route path="confirm" element={<ConfirmEmail />} />
        <Route path="about" element={<About />} />
        <Route path="credits" element={<Credits />} />
        <Route path="hospitals" element={<Hospitals />} />
        <Route path="hospitals/:id" element={<FacilityPage />} />
        <Route path="resources" element={<Resources />} />
        <Route element={<Only />}>
          <Route path="messages" element={<Messages />} />
          <Route path="messages/:thread" element={<Conversation />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route element={<Only portals={['donor']} />}>
          <Route path="donate" element={<Catalogue />} />
          <Route path="donate/:typeId" element={<DonateForm />} />
          <Route path="support/:id" element={<SupportRequest />} />
          <Route path="patients" element={<Patients />} />
          <Route path="donations" element={<Donations />} />
        </Route>
        <Route element={<Only portals={['donor', 'admin']} />}><Route path="donations/:id" element={<DonationPage />} /></Route>
        <Route element={<Only portals={['donor', 'facility']} />}><Route path="history" element={<HistoryPage />} /></Route>
        <Route element={<Only portals={['recipient', 'facility']} />}>
          <Route path="request" element={<RequestPicker />} />
          <Route path="available" element={<Available />} />
          <Route path="requests" element={<Requests />} />
          <Route path="requests/:id" element={<RequestPage />} />
        </Route>
        <Route element={<Only portals={['recipient']} />}>
          <Route path="track" element={<Track />} />
          <Route path="caregivers" element={<Caregivers />} />
        </Route>
        <Route element={<Only portals={['facility']} />}>
          <Route path="incoming" element={<Incoming />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="facility" element={<FacilityProfile />} />
        </Route>
        <Route path="admin" element={<Only portals={['admin']} />}>
          <Route path="accounts" element={<Accounts />} />
          <Route path="requests" element={<RequestReview />} />
          <Route path="equipment" element={<EquipmentReview />} />
          <Route path="matches" element={<Matches />} />
          <Route path="disputes" element={<Disputes />} />
          <Route path="catalogue" element={<CatalogueAdmin />} />
          <Route path="partners" element={<Partners />} />
          <Route path="team" element={<Team />} />
          <Route path="transport" element={<Transport />} />
          <Route path="launch" element={<Launch />} />
          <Route path="activity" element={<ActivityLog />} />
        </Route>
        <Route path="*" element={<div className="p-6"><Empty title="This page does not exist" action={<ButtonLink to="/">Go to the start</ButtonLink>} /></div>} />
      </Route>
    </Routes>
  );
}
const HistoryPage = () => (portalOf(useAuth().user) === 'facility' ? <Incoming history /> : <Donations history />);
