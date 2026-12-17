import { Clock, Compass, Heart, Leaf, Scale, Shield, Users, Wrench } from 'lucide-react';

const lenses = {
  values: { icon: Heart, tone: 'rose', prompt: 'What principles matter here?' },
  feasibility: { icon: Wrench, tone: 'blue', prompt: 'What would it take to make this work?' },
  risk: { icon: Shield, tone: 'amber', prompt: 'What could go wrong?' },
  equity: { icon: Scale, tone: 'purple', prompt: 'Who benefits or faces barriers?' },
  temporal: { icon: Clock, tone: 'slate', prompt: 'How might this change over time?' },
  relational: { icon: Users, tone: 'blue', prompt: 'How might this affect relationships?' },
  ecological: { icon: Leaf, tone: 'green', prompt: 'How might this affect the environment?' },
};

export function getPerspectiveLens(taxonomy: string) {
  const key = taxonomy.toLowerCase() as keyof typeof lenses;
  return Object.hasOwn(lenses, key)
    ? lenses[key]
    : { icon: Compass, tone: 'green', prompt: undefined };
}
