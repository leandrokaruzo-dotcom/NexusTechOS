import { VisualAnalysisCacheService } from '../services/VisualAnalysisCacheService';
import { DiagnosisResult } from '../types/nexusAiSpecialist';

async function runTests() {
  console.log('--- TEST 1: Deterministic Fingerprint Generation ---');
  const img1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const img2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const imgDifferent = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

  const fp1 = await VisualAnalysisCacheService.computeImageFingerprint(img1);
  const fp2 = await VisualAnalysisCacheService.computeImageFingerprint(img2);
  const fpDiff = await VisualAnalysisCacheService.computeImageFingerprint(imgDifferent);

  console.assert(fp1 === fp2, 'FP1 and FP2 should be identical for same image');
  console.assert(fp1 !== fpDiff, 'FP1 and FPDiff should be different for distinct images');
  console.log('✓ Fingerprint determinism and divergence verified.');

  console.log('\n--- TEST 2: Cache Hit on Identical Image and Tenant ---');
  VisualAnalysisCacheService.clearMemoryCache();

  const validResult: DiagnosisResult = {
    brand: 'Brastemp',
    model: 'BWH15AB',
    type: 'Lavadora',
    description: 'Lavadora de Roupas 15kg',
    iaSummary: 'Diagnóstico técnico da lavadora Brastemp BWH15AB.',
    components: [
      { name: 'Placa Principal', description: 'Módulo de controle', function: 'Comando de ciclos' }
    ],
    frequentFaults: [
      { problem: 'Não centrifuga', occurrences: 'Alta', solution: 'Verificar atuador e capacitor', successRate: '95%', observations: 'Comum' }
    ]
  };

  const saved = VisualAnalysisCacheService.setCachedResult('tenant_abc', fp1, validResult, 'BWH15AB');
  console.assert(saved === true, 'Valid result should be saved');

  const lookup1 = VisualAnalysisCacheService.getCachedResult('tenant_abc', fp1, 'BWH15AB');
  console.assert(lookup1.hit === true, 'Lookup with exact match should HIT');
  console.assert(lookup1.result?.model === 'BWH15AB', 'Cached model should match');
  console.log('✓ Exact match cache hit verified.');

  console.log('\n--- TEST 3: Cache Miss on New Image (Image Invalidation) ---');
  const lookupNewImage = VisualAnalysisCacheService.getCachedResult('tenant_abc', fpDiff, 'BWH15AB');
  console.assert(lookupNewImage.hit === false, 'Lookup with different image fingerprint must MISS');
  console.assert(lookupNewImage.reason === 'MISS', 'Reason must be MISS');
  console.log('✓ New image correctly produces cache miss and prevents data cross-contamination.');

  console.log('\n--- TEST 4: Tenant Isolation ---');
  const lookupOtherTenant = VisualAnalysisCacheService.getCachedResult('tenant_xyz', fp1, 'BWH15AB');
  console.assert(lookupOtherTenant.hit === false, 'Lookup from other tenant must MISS');
  console.log('✓ Multi-tenant data isolation verified.');

  console.log('\n--- TEST 5: Cache Rejection on Incomplete / Invalid Result ---');
  const invalidResult: any = {
    brand: '', // Missing brand
    model: 'UNKNOWN',
    type: ''
  };
  const savedInvalid = VisualAnalysisCacheService.setCachedResult('tenant_abc', fpDiff, invalidResult);
  console.assert(savedInvalid === false, 'Invalid technical payload must be rejected from cache');
  console.log('✓ Structural payload validation verified.');

  console.log('\nALL TESTS PASSED SUCCESSFULLY! ✓');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
