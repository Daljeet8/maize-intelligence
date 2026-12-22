from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor
from pptx import Presentation
from pptx.dml.color import RGBColor as PptRGBColor
from pptx.util import Inches as PptInches, Pt as PptPt


ROOT = Path(__file__).resolve().parent
DOCX_PATH = ROOT / "Maize_Yield_Project_Presentation.docx"
PPTX_PATH = ROOT / "Maize_Yield_Project_Presentation.pptx"

GREEN = "14452F"
LIGHT_GREEN = "E8F1EA"
GRAY = "4F5D54"


def add_docx_bullet(document, text, level=0):
    paragraph = document.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
    paragraph.add_run(text)
    return paragraph


def build_docx():
    document = Document()
    section = document.sections[0]
    section.top_margin = Inches(0.65)
    section.bottom_margin = Inches(0.65)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)

    styles = document.styles
    styles["Normal"].font.name = "Aptos"
    styles["Normal"].font.size = Pt(10.5)
    styles["Title"].font.name = "Aptos Display"
    styles["Title"].font.size = Pt(28)
    styles["Title"].font.color.rgb = RGBColor.from_string(GREEN)

    title = document.add_paragraph(style="Title")
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.add_run("India District-Wise Kharif Maize Yield Prediction")

    subtitle = document.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = subtitle.add_run(
        "Environmental and Machine Learning-Based Decision Support System"
    )
    run.bold = True
    run.font.size = Pt(14)
    run.font.color.rgb = RGBColor.from_string(GRAY)

    document.add_paragraph()
    project_overview = document.add_paragraph()
    project_overview.alignment = WD_ALIGN_PARAGRAPH.CENTER
    project_overview.add_run(
        "Project Presentation Document | District-level maize yield analysis"
    )

    document.add_page_break()

    sections = [
        (
            "1. Problem Statement",
            [
                "Maize yield varies across districts due to climate and environmental factors.",
                "Farmers and policymakers need reliable district-level yield information.",
                "Traditional manual analysis is difficult to scale across many districts.",
                "The project evaluates machine learning models for maize yield prediction.",
            ],
        ),
        (
            "2. Objectives",
            [
                "Analyze the relationship between weather conditions and maize yield.",
                "Predict district-level Kharif maize yield.",
                "Compare multiple machine learning models.",
                "Create an interactive analytical dashboard.",
                "Provide historical analysis and clearly labelled future projections.",
            ],
        ),
        (
            "3. Dataset",
            [
                "3,289 historical observations",
                "299 districts",
                "10 states",
                "Historical study period from approximately 2012 to 2022",
                "Target variable: maize yield in tonnes/hectare",
            ],
        ),
        (
            "4. Input Features",
            [
                "Average, minimum and maximum temperature",
                "Maximum seasonal temperature and minimum seasonal temperature",
                "Dew point and humidity",
                "Total rainfall and average daily rainfall",
                "Wind speed at 2 m and 10 m",
                "Solar radiation",
                "Atmospheric pressure",
                "State and District",
            ],
        ),
        (
            "5. Yield Calculation",
            [
                "Yield = Maize Production / Cultivated Maize Area",
                "Production is measured in tonnes.",
                "Area is measured in hectares.",
                "Yield is reported as tonnes/hectare (t/ha).",
            ],
        ),
        (
            "6. Project Workflow",
            [
                "Collect production, area and environmental data.",
                "Calculate the maize yield target.",
                "Clean and merge records by State, District and Year.",
                "Prepare numerical and categorical features.",
                "Train and evaluate multiple models using GroupKFold.",
                "Compare R2, RMSE and MAE.",
                "Save the best trained pipeline.",
                "Deploy it through FastAPI.",
                "Display results in a React dashboard.",
            ],
        ),
        (
            "7. Models Evaluated",
            [
                "Random Forest",
                "Gradient Boosting",
                "Extra Trees",
                "Ridge Regression",
            ],
        ),
        (
            "8. Model Performance",
            [
                "Random Forest: R2 0.642, RMSE 1.167 t/ha, MAE 0.809 t/ha",
                "Gradient Boosting: R2 0.626, RMSE 1.192 t/ha, MAE 0.832 t/ha",
                "Extra Trees: R2 0.612, RMSE 1.215 t/ha, MAE 0.812 t/ha",
                "Ridge Regression: R2 0.549, RMSE 1.311 t/ha, MAE 0.934 t/ha",
                "Random Forest was selected because it achieved the highest R2 and lowest RMSE.",
            ],
        ),
        (
            "9. Why Random Forest?",
            [
                "It learns nonlinear relationships among environmental variables.",
                "It combines many decision trees and averages their predictions.",
                "It is less sensitive to individual outliers.",
                "It supports interactions between temperature, rainfall and other features.",
                "It produced the best measured cross-validation performance.",
            ],
        ),
        (
            "10. GroupKFold Validation",
            [
                "Complete State-District groups remain together in each fold.",
                "Records from the same district are not split between training and testing.",
                "It prevents district information from leaking into validation.",
                "It gives a more realistic estimate of generalization to unseen districts.",
            ],
        ),
        (
            "11. Evaluation Metrics",
            [
                "R2 explains the proportion of yield variation explained by the model.",
                "RMSE measures prediction error magnitude and strongly penalizes large errors.",
                "MAE represents the average absolute prediction error.",
                "Together, R2, RMSE and MAE provide a balanced evaluation.",
            ],
        ),
        (
            "12. Preprocessing",
            [
                "Numerical features with missing values are imputed using the median.",
                "State and District are imputed using the most frequent category.",
                "Numerical features are standardized using StandardScaler.",
                "State and District are converted using OneHotEncoder.",
                "ColumnTransformer applies separate numerical and categorical pipelines.",
                "Preprocessing is fitted only on training data inside each fold.",
            ],
        ),
        (
            "13. Model Deployment",
            [
                "The trained pipeline is stored in a .joblib file.",
                "FastAPI loads the pipeline, metadata and dataset artifacts.",
                "The React frontend sends district and environmental values to the API.",
                "FastAPI validates the input and runs Random Forest prediction.",
                "The predicted yield is returned as JSON.",
                "React displays the result in the dashboard.",
            ],
        ),
        (
            "14. Future Projections",
            [
                "The saved Random Forest pipeline is applied to 2023–2030 estimates.",
                "2023–2026 are labelled environmental-input estimates.",
                "2027–2030 are labelled scenario-based projections.",
                "Dry and wet scenarios adjust rainfall by plus or minus 0.5 historical standard deviations.",
                "Future values are projections, not observed yields.",
                "R2, RMSE and MAE are not calculated for future projections.",
            ],
        ),
        (
            "15. Dashboard Features",
            [
                "Overview dashboard",
                "India and district analysis",
                "Historical yield trends",
                "Environmental analysis",
                "Model performance comparison",
                "Yield prediction interface",
                "Historical data search and download",
                "Future projection and scenario views",
                "Methodology and limitations",
            ],
        ),
        (
            "16. Practical Applications",
            [
                "District-level maize yield monitoring",
                "Climate-risk assessment",
                "Identification of low-yield districts",
                "Agricultural planning",
                "Irrigation and resource allocation support",
                "Comparison of rainfall and temperature effects",
                "Decision support for policymakers and researchers",
            ],
        ),
        (
            "17. Limitations",
            [
                "Historical coverage is limited to the supplied dataset.",
                "Future projections are not observed or accuracy-tested.",
                "The current exports do not provide a complete Punjab record set.",
                "Soil, irrigation, fertilizer, pests and farm practices may be absent.",
                "Extreme weather and policy changes are difficult to predict.",
                "District boundaries and map coverage may be incomplete.",
            ],
        ),
        (
            "18. Future Improvements",
            [
                "Add Punjab-specific district records",
                "Include soil and irrigation data",
                "Add fertilizer and pesticide usage",
                "Integrate real-time and satellite weather data",
                "Include vegetation indexes and soil moisture",
                "Support more crops and seasons",
                "Add mobile and automated advisory features",
                "Implement periodic model retraining",
            ],
        ),
        (
            "19. Viva Question Answers",
            [
                "Random Forest was selected for its highest R2 and lowest RMSE.",
                "Yield is production divided by cultivated area.",
                "GroupKFold keeps complete district groups separate for fair validation.",
                "R2 is not sufficient; RMSE and MAE measure prediction error directly.",
                "RMSE is important because it strongly penalizes large prediction errors.",
                "A Joblib file stores the complete trained preprocessing and model pipeline.",
            ],
        ),
        (
            "20. Conclusion",
            [
                "The project combines environmental data, machine learning and visualization.",
                "It provides district-level maize yield intelligence.",
                "Random Forest demonstrated the strongest measured performance.",
                "The system is deployed as a FastAPI and React application.",
                "Future projections are clearly labelled and not presented as observed yields.",
                "The dashboard can support research and agricultural decision-making.",
            ],
        ),
    ]

    for heading, bullets in sections:
        document.add_heading(heading, level=1)
        for bullet in bullets:
            add_docx_bullet(document, bullet)

    document.add_page_break()
    document.add_heading("2-Minute Demonstration Script", level=1)
    demo_lines = [
        "Open the dashboard and introduce the dataset.",
        "Select a state and district.",
        "Show the historical maize yield trend.",
        "Open Environmental Analysis and discuss temperature and rainfall.",
        "Open Model Performance and explain the Random Forest result.",
        "Run or display a district yield prediction.",
        "Explain the 2023–2030 projections and dry/wet scenarios.",
        "Open Historical Data and demonstrate filtering or download.",
        "Conclude with applications and future improvements.",
    ]
    for line in demo_lines:
        add_docx_bullet(document, line)

    document.save(DOCX_PATH)


def add_ppt_slide(prs, title, bullets, section_label=None):
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = PptRGBColor(246, 247, 244)

    title_shape = slide.shapes.title
    title_shape.text = title
    title_shape.text_frame.paragraphs[0].font.name = "Aptos Display"
    title_shape.text_frame.paragraphs[0].font.size = PptPt(26)
    title_shape.text_frame.paragraphs[0].font.bold = True
    title_shape.text_frame.paragraphs[0].font.color.rgb = PptRGBColor(20, 69, 47)

    body = slide.placeholders[1]
    body.text_frame.clear()
    for index, bullet in enumerate(bullets):
        paragraph = body.text_frame.paragraphs[0] if index == 0 else body.text_frame.add_paragraph()
        paragraph.text = bullet
        paragraph.level = 0
        paragraph.font.name = "Aptos"
        paragraph.font.size = PptPt(17)
        paragraph.font.color.rgb = PptRGBColor(79, 93, 84)
        paragraph.space_after = PptPt(8)

    if section_label:
        box = slide.shapes.add_textbox(PptInches(11.5), PptInches(0.25), PptInches(1.2), PptInches(0.35))
        frame = box.text_frame
        frame.text = section_label
        frame.paragraphs[0].font.size = PptPt(9)
        frame.paragraphs[0].font.bold = True
        frame.paragraphs[0].font.color.rgb = PptRGBColor(83, 128, 98)

    return slide


def build_pptx():
    prs = Presentation()
    prs.slide_width = PptInches(13.333)
    prs.slide_height = PptInches(7.5)

    slide = prs.slides.add_slide(prs.slide_layouts[0])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = PptRGBColor(20, 69, 47)
    title = slide.shapes.title
    title.text = "India District-Wise Kharif Maize Yield Prediction"
    title.text_frame.paragraphs[0].font.name = "Aptos Display"
    title.text_frame.paragraphs[0].font.size = PptPt(34)
    title.text_frame.paragraphs[0].font.bold = True
    title.text_frame.paragraphs[0].font.color.rgb = PptRGBColor(255, 255, 255)
    subtitle = slide.placeholders[1]
    subtitle.text = "Environmental and Machine Learning-Based Decision Support System"
    subtitle.text_frame.paragraphs[0].font.size = PptPt(20)
    subtitle.text_frame.paragraphs[0].font.color.rgb = PptRGBColor(232, 241, 234)

    slides = [
        ("Problem and Objectives", [
            "Yield varies between districts due to climate and environmental factors.",
            "Analyze weather-yield relationships.",
            "Predict district-level maize yield.",
            "Compare models and provide an interactive dashboard.",
        ]),
        ("Dataset", [
            "3,289 observations",
            "299 districts",
            "10 states",
            "Historical period: approximately 2012–2022",
            "Target: Yield in tonnes/hectare",
        ]),
        ("Target and Input Features", [
            "Yield = Production / Cultivated Area",
            "Temperature, dew point and humidity",
            "Rainfall and wind speed",
            "Solar radiation and atmospheric pressure",
            "State and District",
        ]),
        ("Project Workflow", [
            "Data collection",
            "Yield calculation",
            "Cleaning and merging",
            "Preprocessing",
            "Model training and GroupKFold validation",
            "Random Forest deployment",
            "React dashboard visualization",
        ]),
        ("Models and Performance", [
            "Random Forest: R2 0.642; RMSE 1.167; MAE 0.809",
            "Gradient Boosting: R2 0.626; RMSE 1.192; MAE 0.832",
            "Extra Trees: R2 0.612; RMSE 1.215; MAE 0.813",
            "Ridge: R2 0.549; RMSE 1.311; MAE 0.934",
            "Random Forest selected as the best model",
        ]),
        ("Why Random Forest?", [
            "Captures nonlinear relationships",
            "Combines hundreds of decision trees",
            "Handles feature interactions",
            "Less sensitive to individual outliers",
            "Best measured R2 and RMSE",
        ]),
        ("GroupKFold Validation", [
            "Groups complete State-District records",
            "Prevents district leakage between training and testing",
            "Provides fair district-level generalization testing",
            "Used for model comparison",
        ]),
        ("Preprocessing", [
            "Median imputation for numerical variables",
            "Most-frequent imputation for State and District",
            "StandardScaler for numerical features",
            "OneHotEncoder for categorical features",
            "ColumnTransformer combines both pipelines",
        ]),
        ("Deployment and Joblib", [
            "Random Forest pipeline saved as .joblib",
            "FastAPI loads model and dataset artifacts",
            "React sends district and environmental inputs",
            "FastAPI validates and predicts",
            "Dashboard displays the JSON prediction",
        ]),
        ("Future Projections", [
            "Generated for 2023–2030",
            "2023–2026: environmental-input estimates",
            "2027–2030: scenario-based projections",
            "Rainfall scenarios use ±0.5 district standard deviations",
            "Not observed yields and not accuracy-tested",
        ]),
        ("Dashboard Features", [
            "Overview",
            "District and India analysis",
            "Environmental charts",
            "Model performance",
            "Prediction interface",
            "Historical data search",
            "Future projections",
        ]),
        ("Applications", [
            "District maize monitoring",
            "Climate-risk assessment",
            "Resource and irrigation planning",
            "Identification of low-yield districts",
            "Policy and research support",
        ]),
        ("Limitations", [
            "Dataset coverage is limited",
            "Future projections are not observed",
            "Soil and farm-management variables may be absent",
            "Extreme weather is difficult to capture",
            "Punjab coverage should not be assumed from current exports",
        ]),
        ("Future Improvements", [
            "Add Punjab-specific records",
            "Include soil, irrigation and fertilizer data",
            "Add real-time and satellite weather",
            "Support more crops and seasons",
            "Add mobile advisory features",
            "Automate model retraining",
        ]),
        ("Conclusion", [
            "Complete environmental and machine-learning pipeline",
            "Random Forest produced the strongest performance",
            "Interactive React and FastAPI system",
            "Useful decision-support dashboard",
            "Future projections clearly distinguished from actual observations",
        ]),
        ("2-Minute Demo", [
            "Open the overview",
            "Select a state and district",
            "Show the yield trend",
            "Explore environmental analysis",
            "Compare model metrics",
            "Run a prediction",
            "Explain limitations and future scope",
        ]),
    ]

    for title, bullets in slides:
        add_ppt_slide(prs, title, bullets)

    prs.save(PPTX_PATH)


if __name__ == "__main__":
    build_docx()
    build_pptx()
    print(DOCX_PATH)
    print(PPTX_PATH)
