"""Circular Date Precedence Resolver: Prioritizes newer circulars and formats transparent conflict notices."""

from datetime import date
from typing import List, Dict, Any, Optional
import logging

logger = logging.getLogger(__name__)


class PrecedenceResolver:
    """
    Evaluates retrieved circular passages to ensure superseded rules never misguide students:
    1. Inspects 'effective_from' and 'issue_date' across matched documents.
    2. Groups passages by document category / policy topic.
    3. Re-ranks newer notices ahead of older notices in the same category.
    4. Formats transparent conflict advisories if a newer notice updates or supersedes an older one.
    """

    def resolve_precedence(
        self,
        passages: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """
        Sort and annotate passages according to circular publication and effective dates.

        Args:
            passages: Candidate chunks retrieved from the RAG engine.

        Returns:
            Dict containing:
                - sorted_passages: Prioritized passages (latest circulars first).
                - conflict_notice: Optional human-readable advisory notice if superseded policies exist.
                - latest_effective_date: The most recent circular date found.
        """
        if not passages:
            return {
                "sorted_passages": [],
                "conflict_notice": None,
                "latest_effective_date": None,
            }

        # Helper to extract a sortable date
        def extract_date(p: Dict[str, Any]) -> date:
            val = p.get("effective_from") or p.get("issue_date")
            if isinstance(val, date):
                return val
            if isinstance(val, str):
                try:
                    return date.fromisoformat(val)
                except ValueError:
                    pass
            return date.min

        # Sort passages: primarily by relevance score, with date recency tie-breaking/boosting
        # If two passages have high relevance (difference < 0.08), the newer circular takes precedence
        def sort_key(p: Dict[str, Any]):
            rel_score = p.get("relevance_score", 0.0)
            eff_date = extract_date(p)
            # Date boost factor: 1 year of difference gives +0.02 boost to supersede older policies
            days_from_epoch = (eff_date - date(2020, 1, 1)).days if eff_date != date.min else 0
            date_boost = max(0.0, (days_from_epoch / 365.25) * 0.02)
            return rel_score + date_boost

        sorted_passages = sorted(passages, key=sort_key, reverse=True)

        # Detect potential policy revisions across documents in the same category
        conflict_notice: Optional[str] = None
        seen_categories: Dict[str, List[Dict[str, Any]]] = {}

        for p in sorted_passages:
            cat = p.get("category") or "General"
            seen_categories.setdefault(cat, []).append(p)

        for cat, group in seen_categories.items():
            doc_ids = {p.get("document_id") for p in group if p.get("document_id")}
            if len(doc_ids) > 1:
                # Multiple circulars found for the same category
                # Identify latest document and earlier documents
                dates = [(extract_date(p), p.get("document_title", "Circular")) for p in group]
                dates.sort(key=lambda x: x[0], reverse=True)
                latest_date, latest_title = dates[0]
                older_date, older_title = dates[-1]

                if latest_date > older_date and older_date != date.min:
                    conflict_notice = (
                        f"Note: This answer is based on the latest {cat} circular '{latest_title}' "
                        f"(effective {latest_date.strftime('%b %d, %Y')}), which supersedes prior guidelines in '{older_title}'."
                    )
                    break

        latest_date_overall = max([extract_date(p) for p in sorted_passages], default=None)
        latest_date_str = latest_date_overall.isoformat() if latest_date_overall and latest_date_overall != date.min else None

        return {
            "sorted_passages": sorted_passages,
            "conflict_notice": conflict_notice,
            "latest_effective_date": latest_date_str,
        }


precedence_resolver = PrecedenceResolver()
