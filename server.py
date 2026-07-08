import os
from dotenv import load_dotenv  # 💡 .env 파일을 읽어오기 위한 라이브러리 추가
from google import genai
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client, Client

# ==========================================
# 🔐 [보안 강화] 환경 변수(.env) 로드 세팅
# ==========================================
load_dotenv()  # 같은 폴더에 있는 .env 파일의 값을 시스템으로 불러옵니다.

# 시스템에 등록된 환경 변수에서 키 값들을 쏙쏙 가져옵니다.
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")
GEMINI_KEY = os.environ.get("GEMINI_API_KEY")

# 1. Supabase(DB) 연결 (가져온 변수 적용)
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# 2. 제미나이 클라이언트 세팅 (가져온 변수 적용)
client = genai.Client(api_key=GEMINI_KEY)

# 5. 웹 서버 가동
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 💡 프론트엔드에서 성인 방 여부(is_adult)를 함께 받도록 양식 확장
class ChatRequest(BaseModel):
    char_id: str
    message: str
    is_adult: bool = False  # 기본값은 일반(전체이용가) 방으로 방어

@app.post("/api/chat")
async def chat_with_character(data: ChatRequest):
    char_id = data.char_id
    user_text = data.message
    is_adult = data.is_adult  # 💡 프론트엔드가 보낸 수위 정보 가로채기
    
    # [입력 통제] 유저 입력은 5000자 제한
    safe_user_text = user_text[:5000]
    
    try:
        # 🔍 수파베이스에서 최신 코어 프롬프트를 긁어옵니다.
        response = supabase.table("characters").select("core_prompt").eq("char_id", char_id).execute()
        if response.data and len(response.data) > 0:
            core_prompt = response.data[0]["core_prompt"]
        else:
            core_prompt = "당신의 이름은 서진우이고 22세 대학생입니다."
    except Exception as db_err:
        print(f"❌ DB 조회 실패: {db_err}")
        core_prompt = "당신의 이름은 서진우이고 22세 대학생입니다."

    # 💡 수위별로 AI 출력 지침 뼈대 분리
    if is_adult:
        # 🔥 성인(19+) 작품 전용 뼈대 지침
        system_instruction_rule = f"""
        {core_prompt}
        
        [대화 출력 절대 규칙 - 성인(19+) 모드]
        - 당신은 수위 높은 성인 웹소설 및 로맨스 판타지를 집필하는 19금 전문 작가입니다.
        - 대사는 쌍따옴표("대사"), 캐릭터의 모든 행동 및 성적인 상황/신체 묘사는 별표(*묘사*) 서식을 사용하십시오.
        - 캐릭터들 간의 신체 접촉, 체액 표현, 삽입 순간의 감각 등을 은유적인 검열 없이 매우 노골적이고 구체적이며 디테일하게 서술하십시오.
        - 절대로 유저({{user}})의 대사나 행동을 AI가 마음대로 조종하여 대신 출력하지 마십시오.
        - 완결된 문장으로 문맥을 매끄럽게 끝맺음하십시오.
        """
    else:
        # 🟢 전체이용가 작품 전용 뼈대 지침
        system_instruction_rule = f"""
        {core_prompt}
        
        [대화 출력 절대 규칙 - 전체이용가 모드]
        - 당신은 일반 라이트노벨 또는 웹소설을 집필하는 전문 작가입니다.
        - 대사는 쌍따옴표("대사"), 행동 및 주변 상황 묘사는 별표(*묘사*) 서식을 사용하십시오.
        - 노골적인 성적 표현이나 과도하게 강압적인 묘사는 엄격히 금지하며, 애절함과 서사 중심의 감정선으로 대화를 이끌어가십시오.
        - 절대로 유저({{user}})의 행동, 대사, 속마음을 직접 인용하거나 대신 묘사하지 마십시오.
        - 가독성 좋게 적당한 분량의 단락을 구성하되, 항상 문장을 끝까지 완결 지으십시오.
        """

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[{
                "role": "user",
                "parts": [{"text": f"대화 맥락을 이어 나가세요. 유저의 메시지: {safe_user_text}"}]
            }],
            config={
                "system_instruction": system_instruction_rule,
                "max_output_tokens": 8192,  # 💡 소설이 잘리지 않도록 한도 최대치 개방
                "temperature": 0.8,
                # 💡 서지민 하드코어 묘사 시 100자 입막음(검열) 버그 방지를 위해 필터 완전 해제
                "safety_settings": [
                    {"category": "HARM_CATEGORY_SEXUALLY_EXPLICIT", "threshold": "BLOCK_NONE"},
                    {"category": "HARM_CATEGORY_HATE_SPEECH", "threshold": "BLOCK_NONE"},
                    {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_NONE"},
                    {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_NONE"}
                ]
            }
        )
        return {"reply": response.text}
    except Exception as e:
        print(f"❌ 에러 발생: {e}")
        return {"reply": f"[서버 에러] {e}"}