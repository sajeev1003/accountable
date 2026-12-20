import { createBrowserRouter } from 'react-router'
import { LoadedData } from '@/app/LoadedData'
import { CrashPage, NotFound } from '@/app/NotFound'
import { Shell } from '@/app/Shell'
import { ContactPage } from '@/crm/pages/contacts/ContactPage'
import { ContactsPage } from '@/crm/pages/contacts/ContactsPage'
import { DashboardPage } from '@/crm/pages/dashboard/DashboardPage'
import { DealPage } from '@/crm/pages/deals/DealPage'
import { DealsPage } from '@/crm/pages/deals/DealsPage'
import { OrganizationPage } from '@/crm/pages/organizations/OrganizationPage'
import { OrganizationsPage } from '@/crm/pages/organizations/OrganizationsPage'
import { PipelinePage } from '@/crm/pages/pipeline/PipelinePage'

export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <CrashPage />,
    children: [
      {
        element: <LoadedData />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'organizations', element: <OrganizationsPage /> },
          { path: 'organizations/:id', element: <OrganizationPage notFound={<NotFound />} /> },
          { path: 'contacts', element: <ContactsPage /> },
          { path: 'contacts/:id', element: <ContactPage notFound={<NotFound />} /> },
          { path: 'deals', element: <DealsPage /> },
          { path: 'deals/:id', element: <DealPage notFound={<NotFound />} /> },
          { path: 'pipeline', element: <PipelinePage /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])
