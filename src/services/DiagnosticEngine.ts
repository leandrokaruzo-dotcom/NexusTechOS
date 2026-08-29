import { 
  TechnicalModel, 
  TechnicalSymptom, 
  TechnicalErrorCode, 
  TechnicalComponent, 
  TechnicalRule,
  DiagnosticSession,
  DiagnosticHypothesis,
  DiagnosticStepTest,
  TechnicalMeasurement,
  TechnicalDefect,
  TechnicalSolution
} from '../types/index';

export class DiagnosticEngine {
  
  /**
   * Initializes a diagnostic session using the strict flow:
   * Equipment -> Model -> Symptom -> Error Code (optional) -> Hypotheses & Tests
   */
  static initializeSession(
    model: TechnicalModel,
    symptom: TechnicalSymptom | null,
    errorCode: TechnicalErrorCode | null,
    allComponents: TechnicalComponent[],
    allRules: TechnicalRule[] = []
  ): DiagnosticSession {
    const sessionId = `diag-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Find components involved in this model
    const modelComponents = allComponents.filter(comp => 
      model.componentIds?.includes(comp.id) || 
      (symptom && symptom.componentIds?.includes(comp.id))
    );

    // If no specific components found, default to all model components or general board components
    const finalComponents = modelComponents.length > 0 ? modelComponents : allComponents.slice(0, 3);

    // 1. Establish initial hypotheses with baseline probabilities
    const hypotheses: DiagnosticHypothesis[] = finalComponents.map((comp, index) => {
      let initialProb = Math.round(100 / finalComponents.length);
      
      // If symptom lists this component, boost it
      if (symptom && symptom.componentIds?.includes(comp.id)) {
        initialProb += 20;
      }
      
      // If error code is present and related to the component
      if (errorCode && comp.name.toLowerCase().includes(errorCode.code.toLowerCase())) {
        initialProb += 30;
      }

      return {
        componentId: comp.id,
        componentName: comp.name,
        probability: Math.min(90, Math.max(10, initialProb)),
        status: 'active'
      };
    });

    // Normalize probabilities to sum up to 100
    this.normalizeHypotheses(hypotheses);

    // 2. Generate required tests based on symptoms, error codes, and rules
    const tests: DiagnosticStepTest[] = [];
    
    finalComponents.forEach(comp => {
      // Create a test based on component's howToTest
      tests.push({
        id: `test-${comp.id}-${Date.now()}`,
        testName: `Testar ${comp.name}: ${comp.howToTest || 'Medição de integridade elétrica'}`,
        componentId: comp.id,
        componentName: comp.name,
        expectedValue: comp.expectedValues || 'Resistência dentro da faixa do fabricante',
        status: 'pending'
      });
    });

    // Check technical rules matching category, brand, model, symptom
    const matchingRules = allRules.filter(rule => 
      ((rule.model ?? '').toLowerCase() === (model.model ?? '').toLowerCase() && (model.model ?? '') !== '') ||
      (symptom && (rule.symptom ?? '').toLowerCase().includes((symptom.name ?? '').toLowerCase()))
    );

    matchingRules.forEach((rule, idx) => {
      // Find or add custom tests defined in technical rules
      const existingComp = finalComponents.find(c => c.name.toLowerCase().includes(rule.mandatoryTest.toLowerCase()));
      const compId = existingComp?.id || 'comp_general';
      const compName = existingComp?.name || 'Geral';
      
      tests.push({
        id: `rule-test-${idx}-${Date.now()}`,
        testName: `Teste de Regra Técnica: ${rule.mandatoryTest}`,
        componentId: compId,
        componentName: compName,
        expectedValue: rule.expectedResult,
        status: 'pending'
      });
    });

    // 3. Determine system affected
    const systemAffected = symptom?.systemAffected || errorCode?.relatedTrace || 'Sistema de Controle Geral';

    return {
      id: sessionId,
      modelId: model.id,
      modelName: `${model.brand} ${model.model}`,
      symptomId: symptom?.id,
      symptomName: symptom?.name,
      errorCodeId: errorCode?.id,
      errorCodeName: errorCode ? `${errorCode.code} - ${errorCode.name}` : undefined,
      systemAffected,
      hypotheses,
      tests,
      measurements: [],
      currentDiagnosis: `Iniciado diagnóstico para ${model.brand} ${model.model}. Sistema afetado identificado: ${systemAffected}. Aguardando resultados dos testes mecânicos e elétricos.`,
      status: 'running',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Recalculates probabilities and eliminates/confirms hypotheses based on test results
   */
  static updateSessionWithTestResult(
    session: DiagnosticSession,
    testId: string,
    actualValue: string,
    result: 'ok' | 'failed' | 'inconclusive'
  ): DiagnosticSession {
    const updatedTests = session.tests.map(test => {
      if (test.id === testId) {
        return {
          ...test,
          actualValue,
          status: result,
          timestamp: new Date().toISOString()
        };
      }
      return test;
    });

    // Find the test we just ran
    const completedTest = session.tests.find(t => t.id === testId);
    if (!completedTest) return session;

    const componentId = completedTest.componentId;

    // Create a deep copy of hypotheses
    const updatedHypotheses = session.hypotheses.map(hyp => ({ ...hyp }));

    // Apply Decision Engine interactive elimination logic
    if (result === 'failed') {
      // Component failed the test! It is highly probable to be defective.
      updatedHypotheses.forEach(hyp => {
        if (hyp.componentId === componentId) {
          hyp.probability = 95; // Confirm this defective hypothesis
          hyp.status = 'confirmed';
        } else {
          hyp.probability = 2; // Almost eliminate other options
          if (hyp.status === 'confirmed') {
            hyp.status = 'active'; // Revoke confirmation of others
          }
        }
      });
    } else if (result === 'ok') {
      // Component passed the test! It is healthy. Eliminate or reduce hypothesis.
      updatedHypotheses.forEach(hyp => {
        if (hyp.componentId === componentId) {
          hyp.probability = 0;
          hyp.status = 'eliminated';
          hyp.eliminationReason = `Passou no teste: "${completedTest.testName}" com resultado "${actualValue}" (Esperado: ${completedTest.expectedValue})`;
        }
      });
    } else if (result === 'inconclusive') {
      // No change or small reduction
      updatedHypotheses.forEach(hyp => {
        if (hyp.componentId === componentId) {
          hyp.probability = Math.max(5, Math.round(hyp.probability * 0.7));
        }
      });
    }

    // Normalize probabilities of active hypotheses
    this.normalizeHypotheses(updatedHypotheses);

    // Identify if we have a confirmed diagnosis
    const confirmedHyp = updatedHypotheses.find(h => h.status === 'confirmed');
    let currentDiagnosis = '';
    let finalDiagnosis = session.finalDiagnosis;
    let status = session.status;
    let confirmedDefectId = session.confirmedDefectId;

    if (confirmedHyp) {
      currentDiagnosis = `Diagnóstico CONFIRMADO: Falha crítica identificada no componente "${confirmedHyp.componentName}". O teste revelou anormalidade elétrica ou mecânica.`;
      finalDiagnosis = `Defeito confirmado no componente ${confirmedHyp.componentName}.`;
      status = 'completed';
    } else {
      const activeHypotheses = updatedHypotheses.filter(h => h.status === 'active');
      if (activeHypotheses.length === 1 && activeHypotheses[0].probability > 80) {
        currentDiagnosis = `Diagnóstico provável: Alta probabilidade de falha no componente "${activeHypotheses[0].componentName}" (${activeHypotheses[0].probability}%).`;
      } else if (activeHypotheses.length === 0) {
        currentDiagnosis = `Todos os testes de componentes foram concluídos sem identificação de falha direta. Causa provável: Rompimento de chicote elétrico ou falha na rede de alimentação externa.`;
        finalDiagnosis = `Causa externa ou fiação do chicote elétrico.`;
        status = 'completed';
      } else {
        // Sort active hypotheses by probability
        const sortedActive = [...activeHypotheses].sort((a, b) => b.probability - a.probability);
        currentDiagnosis = `Em análise: Suspeita principal em "${sortedActive[0].componentName}" (${sortedActive[0].probability}%). Realize os testes restantes para isolar o defeito.`;
      }
    }

    // Add technical measurement if a value is supplied
    const measurements = [...session.measurements];
    if (actualValue && completedTest) {
      measurements.push({
        id: `meas-${Date.now()}`,
        parameter: `Leitura: ${completedTest.componentName}`,
        value: actualValue,
        unit: completedTest.expectedValue.replace(/[^a-zA-ZΩ°C]/g, '').trim() || 'N/A',
        ok: result === 'ok',
        timestamp: new Date().toISOString()
      });
    }

    return {
      ...session,
      hypotheses: updatedHypotheses,
      tests: updatedTests,
      measurements,
      currentDiagnosis,
      finalDiagnosis,
      status,
      confirmedDefectId,
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Helper function to normalize hypotheses percentages
   */
  private static normalizeHypotheses(hypotheses: DiagnosticHypothesis[]) {
    const active = hypotheses.filter(h => h.status === 'active');
    const confirmed = hypotheses.find(h => h.status === 'confirmed');
    const eliminated = hypotheses.filter(h => h.status === 'eliminated');

    // Reset eliminated to 0%
    eliminated.forEach(h => {
      h.probability = 0;
    });

    if (confirmed) {
      confirmed.probability = 95;
      active.forEach(h => {
        h.probability = Math.round(5 / active.length) || 1;
      });
    } else if (active.length > 0) {
      const sum = active.reduce((acc, h) => acc + h.probability, 0);
      if (sum > 0) {
        active.forEach(h => {
          h.probability = Math.round((h.probability / sum) * 100);
        });
      } else {
        // Distribute equally
        active.forEach(h => {
          h.probability = Math.round(100 / active.length);
        });
      }
    }

    // Cap sum to exactly 100
    const totalActiveProb = hypotheses.reduce((acc, h) => acc + h.probability, 0);
    if (totalActiveProb !== 100 && active.length > 0) {
      const diff = 100 - totalActiveProb;
      // Adjust the highest one
      const sorted = [...active].sort((a, b) => b.probability - a.probability);
      if (sorted[0]) {
        sorted[0].probability = Math.max(0, sorted[0].probability + diff);
      }
    }
  }

  /**
   * Suggests the absolute next best test to run based on active hypothesis probabilities
   */
  static getNextSuggestedTest(session: DiagnosticSession): DiagnosticStepTest | null {
    if (session.status === 'completed') return null;
    
    const pendingTests = session.tests.filter(t => t.status === 'pending');
    if (pendingTests.length === 0) return null;

    // Find the highest probability active hypothesis
    const activeHyp = [...session.hypotheses]
      .filter(h => h.status === 'active')
      .sort((a, b) => b.probability - a.probability);

    if (activeHyp.length > 0) {
      // Find a pending test associated with this component
      const bestTest = pendingTests.find(t => t.componentId === activeHyp[0].componentId);
      if (bestTest) return bestTest;
    }

    // Default to first pending test
    return pendingTests[0];
  }
}
