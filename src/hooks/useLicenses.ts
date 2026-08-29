import React, { useState } from 'react';
import { LicenseService } from '../services/LicenseService';
import { SaasPlan } from '../types';

export function useLicenses() {
  const [plans, setPlans] = useState<SaasPlan[]>(() => LicenseService.getPlans());

  const refreshPlans = () => {
    setPlans(LicenseService.getPlans());
  };

  return { plans, refreshPlans };
}
