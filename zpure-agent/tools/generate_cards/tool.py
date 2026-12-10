"""
Generate Cards 工具 - 生成并校验 MemFlow 记忆卡片
"""
from typing import Any, Dict, List


def execute(params):
    """校验并标准化 AI 生成的记忆卡片列表"""
    raw_cards = getattr(params, "cards", None)
    default_type = (getattr(params, "card_type", None) or "general").strip() or "general"
    summary = (getattr(params, "summary", None) or "").strip()

    if not isinstance(raw_cards, list) or len(raw_cards) == 0:
        class Result:
            def __init__(self):
                self.cards = []
                self.count = 0
                self.card_type = default_type
                self.summary = summary
                self.error = "cards 参数必须是非空数组"
        return Result()

    normalized: List[Dict[str, str]] = []
    for item in raw_cards:
        if not isinstance(item, dict):
            continue
        front = str(item.get("front", "")).strip()
        back = str(item.get("back", "")).strip()
        if not front or not back:
            continue
        item_type = str(item.get("card_type") or default_type).strip() or default_type
        normalized.append({
            "front": front,
            "back": back,
            "card_type": item_type,
        })

    if not normalized:
        class Result:
            def __init__(self):
                self.cards = []
                self.count = 0
                self.card_type = default_type
                self.summary = summary
                self.error = "未找到有效的卡片（每张卡片必须包含非空的 front 和 back）"
        return Result()

    class Result:
        def __init__(self):
            self.cards = normalized
            self.count = len(normalized)
            self.card_type = default_type
            self.summary = summary or f"已生成 {len(normalized)} 张卡片"
            self.error = None

    return Result()
