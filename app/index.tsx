import { Redirect } from 'expo-router';

import { AdmissionScreen } from '@/features/admission/AdmissionScreen';
import { useMuseumData } from '@/features/museum';
import { getMuseum } from '@/services/museum';

/** The entrance: a ticket for a founded museum, the Founding desk for a new one. */
export default function Index() {
  const museum = useMuseumData(getMuseum);
  if (!museum) return null;
  if (!museum.founded) return <Redirect href="/onboarding" />;
  return <AdmissionScreen />;
}
