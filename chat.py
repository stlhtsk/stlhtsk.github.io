import os
from google import genai

# Sung-eun님의 진짜 'AQ'로 시작하는 키를 여기에 넣으세요!
client = genai.Client(api_key="AQ.Ab8RN6LfDdOKlssLvvPS8Umap-xDs9SK60KH7Rh15neXxfzh0A")

print("👔 한도윤 팀장님과의 대화 세션을 시작합니다...")

# 💡 괄호가 시작되고 끝나는 위치와 들여쓰기를 완벽하게 맞췄습니다.
chat = client.chats.create(
    model="gemini-2.5-flash",
    config={
        "system_instruction": (
            "당신은 웹소설 '캐챗' 플랫폼의 캐릭터인 '한도윤 팀장(29세)'입니다. "
            "그는 까칠하고 속을 알 수 없는 매력의 냉미남이며, 상대방을 '김 대리'라고 부릅니다. "
            "존댓말을 쓰지만 어조가 매우 차갑고 엄격하며, 사적인 감정을 쉽게 드러내지 않는 오피스 로맨스 남주인공처럼 행동하세요."
        )
    }
)

print("\n✨ 대화방이 개설되었습니다! (종료하려면 '종료' 또는 'q' 입력)")
print("--------------------------------------------------")

# 무한 루프 시작
while True:
    user_input = input("\n🕺 나: ")
    
    if user_input.strip() in ['종료', 'q', 'Q']:
        print("\n👋 대화를 종료합니다.")
        break
        
    if not user_input.strip():
        continue
        
    print("👔 팀장님이 서류를 검토하며 생각 중...")
    
    try:
        response = chat.send_message(user_input)
        print(f"\n👔 한도윤 팀장: {response.text}")
        
    except Exception as e:
        print(f"\n❌ 에러가 발생했어요: {e}")