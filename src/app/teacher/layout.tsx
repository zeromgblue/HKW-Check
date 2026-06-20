/* eslint-disable */
import React from 'react';
import { PetProvider } from '../../lib/PetContext';
import VirtualPet from '../../components/VirtualPet';

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <PetProvider>
      {/* Teacher Content */}
      {children}
      {/* Virtual Pet Overlay */}
      <VirtualPet />
    </PetProvider>
  );
}
