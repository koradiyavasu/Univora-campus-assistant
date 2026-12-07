"""Web page crawler & HTML cleaner service for university websites with include/exclude filtering."""

import urllib.request
import urllib.parse
import logging
from typing import Dict, Any, List, Optional, Set
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)


class WebCrawlerService:
    """Fetches university web pages, discovers subpages, strips boilerplate clutter, and extracts clean factual text."""

    def _fetch_html(self, clean_url: str, timeout_sec: int = 20) -> str:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36 UnivoraCampusBot/1.0"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        }
        req = urllib.request.Request(clean_url, headers=headers)
        with urllib.request.urlopen(req, timeout=timeout_sec) as response:
            content_type = response.headers.get("Content-Type", "").lower()
            final_url = response.geturl().lower()

            # Reject binary/image/pdf files that redirect or disguise as web pages
            if any(img_type in content_type for img_type in ["image/", "audio/", "video/", "application/pdf", "application/zip", "octet-stream"]):
                raise ValueError(
                    f"The URL points to an image or binary media file ({content_type}) rather than a readable HTML webpage."
                )

            if any(final_url.endswith(ext) for ext in [".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf", ".zip", ".mp4"]):
                raise ValueError(
                    f"The URL redirected to a static file ({response.geturl()}) rather than a webpage."
                )

            return response.read().decode("utf-8", errors="ignore")

    def crawl_single_page(self, url: str, timeout_sec: int = 20) -> Dict[str, Any]:
        """
        Fetch and parse clean text from a single university webpage.

        Args:
            url: Target website URL (http or https).
            timeout_sec: Maximum request timeout in seconds.

        Returns:
            Dict containing:
                - title: Extracted clean webpage title
                - url: Original URL
                - text: Cleaned textual content
                - char_count: Length of extracted text
                - child_links: List of internal child URLs discovered on this page
        """
        clean_url = url.strip()
        if not (clean_url.startswith("http://") or clean_url.startswith("https://")):
            clean_url = f"https://{clean_url}"

        logger.info(f"Crawling university web page: {clean_url}")

        try:
            html = self._fetch_html(clean_url, timeout_sec=timeout_sec)
        except Exception as exc:
            logger.error(f"Failed to fetch webpage '{clean_url}': {exc}")
            raise ValueError(f"Could not connect to URL '{clean_url}': {exc}")

        soup = BeautifulSoup(html, "html.parser")

        # Discover internal links before stripping tags
        base_parsed = urllib.parse.urlparse(clean_url)
        discovered_links: List[str] = []
        for a_tag in soup.find_all("a", href=True):
            href = a_tag["href"].strip()
            if not href or href.startswith("#") or href.startswith("javascript:") or href.startswith("mailto:") or href.startswith("tel:"):
                continue
            resolved = urllib.parse.urljoin(clean_url, href)
            # Remove hash anchors
            resolved_parsed = urllib.parse.urlparse(resolved)
            clean_child_url = urllib.parse.urlunparse((
                resolved_parsed.scheme,
                resolved_parsed.netloc,
                resolved_parsed.path,
                "", "", ""
            )).rstrip("/")
            if not clean_child_url:
                continue

            # Only stay within the same base host domain
            if resolved_parsed.netloc.lower() == base_parsed.netloc.lower():
                # Avoid binary downloads
                lower_path = resolved_parsed.path.lower()
                if not any(lower_path.endswith(ext) for ext in [".pdf", ".jpg", ".png", ".zip", ".exe", ".docx", ".mp4"]):
                    discovered_links.append(clean_child_url)

        # Extract title
        page_title = "University Web Page"
        if soup.title and soup.title.string:
            raw_title = soup.title.string.strip()
            page_title = raw_title.replace("\n", " ").strip()
        elif soup.find("h1"):
            page_title = soup.find("h1").get_text().strip()

        # Strip navigation, footers, headers, scripts, styles, forms, and icons
        unwanted_tags = [
            "script", "style", "nav", "footer", "header", "noscript",
            "svg", "aside", "form", "button", "iframe"
        ]
        for tag in soup(unwanted_tags):
            tag.decompose()

        # Extract clean text with single-space separators and strip null bytes
        clean_text = soup.get_text(separator=" ", strip=True).replace("\x00", "")
        normalized_text = " ".join(clean_text.split())

        if len(normalized_text) < 50:
            raise ValueError("The target webpage contains insufficient readable text (less than 50 characters).")

        return {
            "title": page_title[:250],
            "url": clean_url,
            "text": normalized_text,
            "char_count": len(normalized_text),
            "child_links": list(dict.fromkeys(discovered_links)),  # unique list
        }

    def rank_candidate_links(
        self,
        root_data: Dict[str, Any],
        include_paths: Optional[List[str]] = None,
        exclude_paths: Optional[List[str]] = None,
        existing_urls: Optional[Set[str]] = None,
    ) -> List[str]:
        """Filter and rank discovered internal child links by topic relevance, skipping duplicates."""
        clean_include = [p.strip().lower() for p in (include_paths or []) if p.strip()]
        clean_exclude = [p.strip().lower() for p in (exclude_paths or []) if p.strip()]
        already_crawled = {u.rstrip("/").lower() for u in (existing_urls or set()) if u}

        root_norm_url = root_data["url"].rstrip("/")
        root_parsed = urllib.parse.urlparse(root_norm_url)
        path_segments = [s for s in root_parsed.path.replace("-", " ").replace("_", " ").replace("/", " ").split() if len(s) > 2]
        title_words = [w.lower() for w in root_data.get("title", "").replace("|", " ").replace("-", " ").split() if len(w) > 2]
        topic_keywords = list(dict.fromkeys(path_segments + title_words))

        scored_candidates: List[tuple] = []
        seen: Set[str] = {root_norm_url.lower()}

        for link in root_data.get("child_links", []):
            norm_link = link.rstrip("/")
            link_lower = norm_link.lower()
            if link_lower in seen or link_lower in already_crawled:
                continue
            seen.add(link_lower)

            # Respect explicit user exclude paths (empty = exclude nothing)
            if clean_exclude and any(exc in link_lower for exc in clean_exclude):
                continue

            # Respect explicit user include paths if provided
            if clean_include and not any(inc in link_lower for inc in clean_include):
                continue

            score = 0
            for kw in topic_keywords:
                if kw in link_lower:
                    score += 10
            if root_parsed.path and root_parsed.path.strip("/") and root_parsed.path.strip("/") in norm_link:
                score += 15
            score += max(0, 10 - norm_link.count("/"))

            scored_candidates.append((score, norm_link))

        scored_candidates.sort(key=lambda x: x[0], reverse=True)
        return [link for _, link in scored_candidates]

    def crawl_with_filters(
        self,
        root_url: str,
        max_pages: int = 1,
        include_paths: Optional[List[str]] = None,
        exclude_paths: Optional[List[str]] = None,
        existing_urls: Optional[Set[str]] = None,
        timeout_sec: int = 20,
    ) -> List[Dict[str, Any]]:
        """
        Crawl a root page and optionally up to max_pages matching include/exclude criteria.

        Args:
            root_url: Starting university webpage URL.
            max_pages: Maximum number of pages to crawl (1 to 200).
            include_paths: Optional list of strings that must be in the URL path.
            exclude_paths: Optional list of strings that must NOT be in the URL path.
            existing_urls: Optional set of already-indexed URLs to skip.
            timeout_sec: Request timeout.

        Returns:
            List of parsed page dicts (title, url, text, char_count).
        """
        cap = max(1, min(max_pages, 200))

        logger.info(
            f"Crawling root='{root_url}' with max_pages={cap}, include={include_paths}, exclude={exclude_paths}"
        )

        results: List[Dict[str, Any]] = []
        visited: Set[str] = set()

        # 1. Crawl root page first
        root_data = self.crawl_single_page(root_url, timeout_sec=timeout_sec)
        root_norm_url = root_data["url"].rstrip("/")
        visited.add(root_norm_url.lower())
        results.append(root_data)

        if cap <= 1:
            return results

        # 2. Rank candidate child links
        top_candidates = self.rank_candidate_links(
            root_data=root_data,
            include_paths=include_paths,
            exclude_paths=exclude_paths,
            existing_urls=existing_urls,
        )

        logger.info(
            f"Candidate scoring found {len(top_candidates)} candidate pages. Crawling up to {cap - 1} subpages."
        )

        # 3. Crawl top candidate subpages up to the cap
        for child_url in top_candidates:
            if len(results) >= cap:
                break
            if child_url.lower() in visited:
                continue

            visited.add(child_url.lower())
            try:
                page_data = self.crawl_single_page(child_url, timeout_sec=timeout_sec)
                results.append(page_data)
                logger.info(f"Subpage crawled successfully: '{child_url}' ({page_data['char_count']} chars)")
            except Exception as e:
                logger.warning(f"Skipping subpage '{child_url}' due to crawl error: {e}")

        return results


web_crawler_service = WebCrawlerService()
